import { vehicles } from '../data';
import { lazy } from '../lazy';
import { type LoggedTrip, tripsIn } from '../periodTrips';
import { logbook } from '../timeline';
import { violationsByVehicle } from './violations';

/**
 * Driving Score demo fixtures, computed with the same arithmetic the backend
 * scores with — not drawn scores with invented violations underneath.
 *
 * Each vehicle's mileage for a period is its logbook trips in it (see
 * `periodTrips.ts`, which the fuel and eco screens sum too), and its
 * violations are those trips' own (`violations.ts`); the score falls out of
 * the backend's formula, `round(100 × (D − cost) / D)` with point
 * violations costing `weight × 0.1`. A trailer's trips carry speeding only:
 * it is towed at the truck's speed, but has no engine to be harsh with.
 */

export const DRIVING_CRITERIA = [
  { slug: 'speeding', name: 'Speeding' },
  { slug: 'harsh-acceleration', name: 'Harsh acceleration' },
  { slug: 'harsh-braking', name: 'Harsh braking' },
  { slug: 'harsh-cornering', name: 'Harsh cornering' },
] as const;

type CriterionSlug = (typeof DRIVING_CRITERIA)[number]['slug'];

const BANDS = { excellent: 95, good: 80, average: 60 };
export const levelOf = (score: number | null): 'excellent' | 'good' | 'average' | 'poor' | null => {
  if (score === null) return null;
  if (score >= BANDS.excellent) return 'excellent';
  if (score >= BANDS.good) return 'good';
  if (score >= BANDS.average) return 'average';
  return 'poor';
};

export interface DrivingViolation {
  id: string;
  /** The logbook trip it happened in: every violation happens while driving. */
  tripId: string;
  vehicleId: string;
  driverId: string | null;
  criterion: CriterionSlug;
  value: number;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  tier: number;
  weight: number;
  distanceKm: number;
  durationSec: number;
  lat: number | null;
  lon: number | null;
  endLat: number | null;
  endLon: number | null;
  begin: string;
}

/** One vehicle under one driver (or none): the trips that pair drove, and their violations. */
export interface VehicleBase {
  vehicleId: string;
  name: string;
  plateNumber: string;
  driverId: string | null;
  driverName: string | null;
  violations: DrivingViolation[];
}

const driverOfTrip = (trip: LoggedTrip) => trip.driver ?? null;

/**
 * A base per vehicle and driver, since drivers share units (`rota.ts`): a
 * driver's rows are the trips they drove, whichever unit it was. A vehicle
 * without trips keeps one base under its paired driver, so it still lists.
 */
function buildBase(): VehicleBase[] {
  const byVehicle = violationsByVehicle();
  return vehicles.flatMap((v) => {
    const crews = new Map<string, { id: string; name: string } | null>();
    for (const trip of logbook) {
      if (trip.vehicleId !== v.id) continue;
      const driver = driverOfTrip(trip);
      crews.set(driver?.id ?? '', driver);
    }
    if (crews.size === 0) crews.set(v.driver?.id ?? '', v.driver ?? null);
    return [...crews.values()].map((driver) => ({
      vehicleId: v.id,
      name: v.name,
      plateNumber: v.plateNumber,
      driverId: driver?.id ?? null,
      driverName: driver?.name ?? null,
      violations: (byVehicle.get(v.id) ?? []).filter(
        (violation) => violation.driverId === (driver?.id ?? null)
      ),
    }));
  });
}

/** The base's own logbook trips that began inside the window. */
export const tripsOfBase = (b: VehicleBase, from: string, to: string) =>
  tripsIn(from, to, new Set([b.vehicleId])).filter(
    (trip) => (driverOfTrip(trip)?.id ?? null) === b.driverId
  );

/** Built on first use: it scans every vehicle against the whole logbook. */
export const getBase = lazy(buildBase);

export const costOf = (v: DrivingViolation): number => v.weight * Math.max(v.distanceKm, 0.1);
export const scoreOf = (distanceKm: number, cost: number): number | null =>
  distanceKm < 10
    ? null
    : Math.round(Math.min(100, Math.max(0, (100 * (distanceKm - cost)) / distanceKm)));

/** The driver-ranking id for trips without a driver. */
export const UNASSIGNED = 'unassigned';

export interface Scope {
  vehicleIds?: string[];
  driverIds?: string[];
  criteria?: string[];
}

export function inScope(b: VehicleBase, scope: Scope): boolean {
  if (scope.vehicleIds && scope.vehicleIds.length > 0 && !scope.vehicleIds.includes(b.vehicleId))
    return false;
  if (scope.driverIds && scope.driverIds.length > 0) {
    // `unassigned` is the ranking's row for trips with no driver: as a filter
    // it means "driverId is NULL", the way the API reads it.
    const matches = b.driverId
      ? scope.driverIds.includes(b.driverId)
      : scope.driverIds.includes(UNASSIGNED);
    if (!matches) return false;
  }
  return true;
}

export function violationInRange(
  v: DrivingViolation,
  from: string,
  to: string,
  scope?: Scope
): boolean {
  if (scope?.criteria && scope.criteria.length > 0 && !scope.criteria.includes(v.criterion))
    return false;
  return v.begin >= from && v.begin < to;
}

export function breakdown(violations: DrivingViolation[]) {
  const cells: Record<string, { count: number; amount: number; cost: number }> = {};
  for (const v of violations) {
    const cell = cells[v.criterion] ?? { count: 0, amount: 0, cost: 0 };
    cell.count += 1;
    cell.amount += v.distanceKm;
    cell.cost += costOf(v);
    cells[v.criterion] = cell;
  }
  return cells;
}
