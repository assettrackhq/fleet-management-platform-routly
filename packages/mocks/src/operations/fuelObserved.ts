import { vehicles } from '../data';
import type { DayBucket } from '../periodTrips';
import type { FuelRow } from './fuel';
import { filterFuelEvents, fuelLevelOn, simulationDay } from './fuelEvents';

/**
 * What the fuel overview reads off the simulated tanks rather than inventing:
 * how many fills and drains a row's vehicles had in the window, and how full
 * their tanks were on average. Consumption and distance are the logbook's.
 */

const DAY = 86_400_000;

export interface FuelScope {
  vehicleId?: string | null;
  driverId?: string | null;
  groupId?: string | null;
}

/** The vehicles a filtered query covers, or null when it covers the fleet. */
export function vehiclesInScope(scope: FuelScope): Set<string> | null {
  if (!scope.vehicleId && !scope.driverId && !scope.groupId) return null;
  return new Set(
    vehicles
      .filter(
        (v) =>
          (!scope.vehicleId || v.id === scope.vehicleId) &&
          (!scope.driverId || v.driverId === scope.driverId) &&
          (!scope.groupId || v.groupId === scope.groupId)
      )
      .map((v) => v.id)
  );
}

function withEvents(row: FuelRow, vehicleIds: string[], from: number, to: number): FuelRow {
  const events = filterFuelEvents({
    from: new Date(from).toISOString(),
    to: new Date(to).toISOString(),
    vehicleIds: new Set(vehicleIds),
  });
  const drains = events.filter((event) => event.type === 'FUEL_DRAIN');
  return {
    ...row,
    fillCount: events.length - drains.length,
    drainCount: drains.length,
    suddenDrainCount: drains.filter((event) => event.data.drainType === 'sudden').length,
  };
}

function meanLevel(vehicleIds: string[], days: number[]): number | null {
  const readings = vehicleIds.flatMap((vehicleId) =>
    days.flatMap((day) => {
      const level = fuelLevelOn(vehicleId, day);
      return level === null ? [] : [level];
    })
  );
  return readings.length ? Math.round(readings.reduce((a, b) => a + b, 0) / readings.length) : null;
}

/** A row over a whole window. Outside the simulated span it has no fills and no level. */
export function observedOver(row: FuelRow, vehicleIds: string[], from: string, to: string) {
  const start = Date.parse(from);
  const end = Date.parse(to);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return row;
  const days: number[] = [];
  for (let time = start; time <= end; time += DAY) {
    const day = simulationDay(time);
    if (day !== null) days.push(day);
  }
  if (days.length === 0) return row;
  return { ...withEvents(row, vehicleIds, start, end), avgFuelLevel: meanLevel(vehicleIds, days) };
}

/** A row for one day of a window. */
export function observedOn(row: FuelRow, vehicleIds: string[], bucket: DayBucket) {
  const day = simulationDay(bucket.start);
  if (day === null) return row;
  return {
    // The bucket's own end: a day the clocks change on is not 24 hours long.
    ...withEvents(row, vehicleIds, bucket.start, Date.parse(bucket.to)),
    avgFuelLevel: meanLevel(vehicleIds, [day]),
  };
}
