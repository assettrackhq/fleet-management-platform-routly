import { Prisma, type PrismaClient } from '@prisma/client';
import { fuelConsumed, openingLevels } from 'fleet-telematics-analytics';
import type { FuelBucketRow, FuelIdentBucket, TelemetryStats } from 'fleet-telematics-store';

/**
 * Litres burnt: the one place that puts the telemetry store's fuel readings
 * together with the refuel events.
 *
 * The store knows the level at the start and end of a period, from its hourly
 * rollup. It cannot know what was poured in between, because a rollup sees one
 * insert block and never two points either side of a refuel. The refuel events
 * do, so the volume of FUEL_FILL events is added here, through
 * `fuelConsumed`, whichever backend answered.
 *
 * Both edges of a window round out to whole hours, as the rollup does, so the
 * refuels counted are the ones inside the same hours.
 */

export interface FuelVehicle {
  id: string;
  ident: string | null;
}

const HOUR_MS = 3_600_000;
const hourFloor = (date: Date) => new Date(Math.floor(date.getTime() / HOUR_MS) * HOUR_MS);

/** Litres poured in per vehicle, and per UTC day when `byDay`. */
async function refills(
  prisma: PrismaClient,
  vehicleIds: string[],
  from: Date,
  to: Date,
  byDay: boolean
): Promise<Array<{ vehicleId: string; day: string; litres: number }>> {
  if (vehicleIds.length === 0) return [];
  const day = byDay
    ? Prisma.sql`to_char(date_trunc('day', e.timestamp AT TIME ZONE 'UTC'), 'YYYY-MM-DD')`
    : Prisma.sql`''`;
  const rows = await prisma.$queryRaw<Array<{ vehicleId: string; day: string; litres: unknown }>>`
    SELECT
      e.vehicle_id AS "vehicleId",
      ${day} AS day,
      COALESCE(SUM(e."value"), 0) AS litres
    FROM "event" e
    WHERE e.type = 'FUEL_FILL'
      AND e.vehicle_id IN (${Prisma.join(vehicleIds.map((id) => Prisma.sql`${id}::uuid`))})
      AND e.timestamp >= ${hourFloor(from)} AND e.timestamp <= ${to}
    GROUP BY e.vehicle_id, day
  `;
  return rows.map((row) => ({ ...row, litres: Number(row.litres) }));
}

/** Each vehicle's stats with `fuel_consumed` filled in, for the window as a whole. */
export async function withFuelConsumed(
  prisma: PrismaClient,
  statsByVehicle: Map<string, TelemetryStats>,
  from: Date,
  to: Date
): Promise<Map<string, TelemetryStats>> {
  const litres = new Map<string, number>();
  for (const row of await refills(prisma, [...statsByVehicle.keys()], from, to, false)) {
    litres.set(row.vehicleId, row.litres);
  }

  const result = new Map<string, TelemetryStats>();
  for (const [vehicleId, stats] of statsByVehicle) {
    const measured = (stats.fuel_points ?? 0) > 0;
    result.set(vehicleId, {
      ...stats,
      fuel_consumed: measured
        ? fuelConsumed({
            opening: stats.first_fuel,
            closing: stats.last_fuel,
            refilled: litres.get(vehicleId) ?? 0,
          })
        : 0,
    });
  }
  return result;
}

/**
 * Per-device buckets turned into the fleet's: each device's bucket opens where
 * the one before closed and is floored at zero on its own, then the devices are
 * summed. `bucketKey` maps a UTC day to the bucket it falls in, which is how the
 * store spells a week.
 */
export async function fuelBucketRows(
  prisma: PrismaClient,
  vehicles: FuelVehicle[],
  rows: FuelIdentBucket[],
  from: Date,
  to: Date,
  bucketKey: (day: string) => string
): Promise<FuelBucketRow[]> {
  const idByIdent = new Map<string, string>();
  for (const vehicle of vehicles) if (vehicle.ident) idByIdent.set(vehicle.ident, vehicle.id);

  const litres = new Map<string, number>();
  for (const row of await refills(prisma, [...idByIdent.values()], from, to, true)) {
    const key = `${row.vehicleId}|${bucketKey(row.day)}`;
    litres.set(key, (litres.get(key) ?? 0) + row.litres);
  }

  const byIdent = new Map<string, FuelIdentBucket[]>();
  for (const row of rows) byIdent.set(row.ident, [...(byIdent.get(row.ident) ?? []), row]);

  const totals = new Map<
    string,
    { consumed: number; distance: number; avgs: number[]; n: number }
  >();
  for (const [ident, own] of byIdent) {
    const vehicleId = idByIdent.get(ident);
    const sorted = [...own].sort((a, b) => a.bucket.localeCompare(b.bucket));
    const openings = openingLevels(sorted);
    sorted.forEach((row, index) => {
      const total = totals.get(row.bucket) ?? { consumed: 0, distance: 0, avgs: [], n: 0 };
      total.consumed += fuelConsumed({
        opening: openings[index],
        closing: row.last_fuel,
        refilled: vehicleId ? (litres.get(`${vehicleId}|${row.bucket}`) ?? 0) : 0,
      });
      // A swap gives one vehicle two series in a bucket: its refills count once.
      if (vehicleId) litres.delete(`${vehicleId}|${row.bucket}`);
      total.distance += row.distance;
      total.avgs.push(row.avg_fuel);
      total.n += row.fuel_points;
      totals.set(row.bucket, total);
    });
  }

  return [...totals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([bucket, total]) => ({
      bucket,
      fuel_consumed: total.consumed,
      distance: total.distance,
      avg_fuel: total.avgs.reduce((sum, value) => sum + value, 0) / total.avgs.length,
      fuel_points: total.n,
    }));
}
