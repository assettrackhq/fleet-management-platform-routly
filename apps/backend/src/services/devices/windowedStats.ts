import type { PrismaClient } from '@prisma/client';
import type { FuelIdentBucket, TelemetryStats } from 'fleet-telematics-engine';
import { type IdentWindow, resolveIdentWindowsBulk } from './identWindows.js';

/** Idents per telemetry round trip: every provider puts them into the query itself. */
export const IDENT_BATCH = 500;

/** Fan a bulk lookup out over bounded batches and merge what comes back. */
export async function inBatches<V>(
  idents: string[],
  load: (batch: string[]) => Promise<Map<string, V>>
): Promise<Map<string, V>> {
  const merged = new Map<string, V>();
  for (let offset = 0; offset < idents.length; offset += IDENT_BATCH) {
    const batch = await load(idents.slice(offset, offset + IDENT_BATCH));
    for (const [ident, value] of batch) merged.set(ident, value);
  }
  return merged;
}

/**
 * One vehicle's stats from the segments a device swap cuts its window into,
 * oldest first. Counters add up; the level at the start comes from the first
 * segment that measured it and the level at the end from the last.
 */
export function mergeStats(parts: TelemetryStats[]): TelemetryStats | null {
  const [only, ...rest] = parts;
  if (!only) return null;
  if (rest.length === 0) return only;
  const points = parts.reduce((sum, part) => sum + part.points, 0);
  const fuelPoints = parts.reduce((sum, part) => sum + (part.fuel_points ?? 0), 0);
  const measured = parts.filter((part) => (part.fuel_points ?? 0) > 0);
  const counters = parts.filter((part) => part.engine_hours !== null);
  return {
    points,
    max_speed: Math.max(...parts.map((part) => part.max_speed)),
    avg_speed: points > 0 ? parts.reduce((sum, p) => sum + p.avg_speed * p.points, 0) / points : 0,
    distance: parts.reduce((sum, part) => sum + part.distance, 0),
    engine_hours:
      counters.length > 0
        ? counters.reduce((sum, part) => sum + (part.engine_hours ?? 0), 0)
        : null,
    first_timestamp: only.first_timestamp,
    last_timestamp: parts[parts.length - 1].last_timestamp,
    first_fuel: measured[0]?.first_fuel ?? 0,
    last_fuel: measured[measured.length - 1]?.last_fuel ?? 0,
    avg_fuel:
      fuelPoints > 0
        ? measured.reduce((sum, part) => sum + (part.avg_fuel ?? 0) * (part.fuel_points ?? 0), 0) /
          fuelPoints
        : 0,
    fuel_points: fuelPoints,
  };
}

interface StatsReader {
  getStatsByIdentBulk(idents: string[], from: Date, to: Date): Promise<Map<string, TelemetryStats>>;
}

/**
 * Each vehicle's stats over `[from, to]`, read from the tracker that was in it
 * at the time. A window a swap cuts in two is queried per segment and merged;
 * a vehicle with no tracker in the range has no entry. One assignment query,
 * then one store query per distinct segment range, however many vehicles.
 */
export async function statsByVehicle(
  prisma: Pick<PrismaClient, 'deviceAssignment'>,
  telemetry: StatsReader,
  vehicleIds: string[],
  from: Date,
  to: Date
): Promise<Map<string, TelemetryStats>> {
  const windows = await resolveIdentWindowsBulk(prisma, vehicleIds, from, to);
  const ranges = new Map<string, { from: Date; to: Date; idents: Set<string> }>();
  for (const own of windows.values()) {
    for (const window of own) {
      const key = `${window.from.getTime()}|${window.to.getTime()}`;
      const range = ranges.get(key) ?? { from: window.from, to: window.to, idents: new Set() };
      range.idents.add(window.ident);
      ranges.set(key, range);
    }
  }
  const read = new Map<string, Map<string, TelemetryStats>>();
  for (const [key, range] of ranges) {
    read.set(
      key,
      await inBatches([...range.idents], (batch) =>
        telemetry.getStatsByIdentBulk(batch, range.from, range.to)
      )
    );
  }

  const result = new Map<string, TelemetryStats>();
  for (const [vehicleId, own] of windows) {
    const parts = own.flatMap((window: IdentWindow) => {
      const stats = read.get(`${window.from.getTime()}|${window.to.getTime()}`)?.get(window.ident);
      return stats ? [stats] : [];
    });
    const merged = mergeStats(parts);
    if (merged) result.set(vehicleId, merged);
  }
  return result;
}

interface BucketReader {
  getFuelBuckets(
    idents: string[],
    from: Date,
    to: Date,
    bucket: 'day' | 'week'
  ): Promise<FuelIdentBucket[]>;
}

/**
 * The fuel buckets of each vehicle from the tracker it had at the time, one
 * store query per distinct segment range. Rows are keyed `vehicleId:ident`
 * rather than by ident alone, so a tracker that moved between vehicles in the
 * range counts for each only over its own segment, and the matching
 * `vehicles` list maps that key back to the vehicle for `fuelBucketRows`.
 */
export async function fuelBucketsByVehicle(
  prisma: Pick<PrismaClient, 'deviceAssignment'>,
  telemetry: BucketReader,
  vehicleIds: string[],
  from: Date,
  to: Date,
  bucket: 'day' | 'week'
): Promise<{ vehicles: Array<{ id: string; ident: string }>; rows: FuelIdentBucket[] }> {
  const windows = await resolveIdentWindowsBulk(prisma, vehicleIds, from, to);
  const ranges = new Map<string, { from: Date; to: Date; owners: Map<string, string[]> }>();
  for (const [vehicleId, own] of windows) {
    for (const window of own) {
      const key = `${window.from.getTime()}|${window.to.getTime()}`;
      const range = ranges.get(key) ?? { from: window.from, to: window.to, owners: new Map() };
      range.owners.set(window.ident, [...(range.owners.get(window.ident) ?? []), vehicleId]);
      ranges.set(key, range);
    }
  }

  const vehicles = new Map<string, { id: string; ident: string }>();
  const rows: FuelIdentBucket[] = [];
  for (const range of ranges.values()) {
    const idents = [...range.owners.keys()];
    for (let offset = 0; offset < idents.length; offset += IDENT_BATCH) {
      const batch = await telemetry.getFuelBuckets(
        idents.slice(offset, offset + IDENT_BATCH),
        range.from,
        range.to,
        bucket
      );
      for (const row of batch) {
        for (const vehicleId of range.owners.get(row.ident) ?? []) {
          const key = `${vehicleId}:${row.ident}`;
          vehicles.set(key, { id: vehicleId, ident: key });
          rows.push({ ...row, ident: key });
        }
      }
    }
  }
  return { vehicles: [...vehicles.values()], rows };
}
