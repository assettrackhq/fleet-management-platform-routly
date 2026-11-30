import type { CurrentDriver } from '@routly/shared';
import { driverAssignments } from './assignments';
import { vehicles } from './data';
import type { ActivityFilter } from './timeline';

export { driverAssignments } from './assignments';
export * from './timeline';

/**
 * What each vehicle did and who drove it: the activity timeline, the driver
 * assignments and the running totals.
 *
 * Split from `live.ts`, which kept the fleet board, the alerts and the cards.
 * Each list here answers per vehicle, as the API does — a filter the demo
 * ignored showed every vehicle page the first vehicle's history.
 */

const iso = (d: Date) => d.toISOString();
const minutesAgo = (n: number) => iso(new Date(Date.now() - n * 60_000));

const isTowed = (vehicleId: string) =>
  vehicles.find((vehicle) => vehicle.id === vehicleId)?.assetClass === 'UNPOWERED';

// --- Driver assignments -----------------------------------------------------

/** By vehicle and driver, and by overlap with the window, as the API answers. */
export function filterDriverAssignments(filter: Omit<ActivityFilter, 'types'> = {}) {
  const { vehicleId, driverId, from, to } = filter;
  return driverAssignments.filter(
    (row) =>
      (!vehicleId || row.vehicleId === vehicleId) &&
      (!driverId || row.driverId === driverId) &&
      (!to || row.startedAt <= to) &&
      (!from || row.endedAt === null || row.endedAt >= from)
  );
}

/**
 * Who is behind the wheel right now, per vehicle id — the open interval
 * first, null with none. The same rule the API
 * resolves in `getCurrentDrivers`, over the same fixtures the list and live
 * handlers serve.
 */
export function currentDriverByVehicle(): Map<string, CurrentDriver | null> {
  const open = new Map(
    driverAssignments
      .filter((row) => row.endedAt === null)
      .map((row): [string, CurrentDriver] => [
        row.vehicleId,
        {
          id: row.driverId,
          name: row.Driver.name,
          since: row.startedAt,
          source: row.source,
        },
      ])
  );
  const byVehicle = new Map<string, CurrentDriver | null>();
  for (const vehicle of vehicles) {
    const fromInterval = open.get(vehicle.id) ?? null;
    if (fromInterval) {
      byVehicle.set(vehicle.id, fromInterval);
    } else {
      byVehicle.set(vehicle.id, null);
    }
  }
  return byVehicle;
}

// --- Running totals ---------------------------------------------------------

/**
 * Odometer and engine hours per vehicle.
 *
 * Half follow the device and half are integrated from positions, because the
 * `gps` source is what the panel explains at length and it cannot explain it
 * with no row in that state. A trailer has no engine hours: the API answers 0
 * for a vehicle that never accumulated any, because nothing switched it on.
 */
export function accumulators(vehicleId: string) {
  const index = Math.max(
    0,
    vehicles.findIndex((vehicle) => vehicle.id === vehicleId)
  );
  // The odometer the last message carries, so the "Now" column and the
  // Data tab read the same number; the formula is for a vehicle without one.
  const reported = vehicles[index]?.lastPosition?.mileage;
  return {
    odometerKm: typeof reported === 'number' ? Math.round(reported) : 48_500 + index * 7_310,
    engineHours: isTowed(vehicleId) ? 0 : 2_140 + index * 168,
    odometerSource: index % 2 === 0 ? ('device' as const) : ('gps' as const),
    updatedAt: minutesAgo(4 + index),
  };
}
