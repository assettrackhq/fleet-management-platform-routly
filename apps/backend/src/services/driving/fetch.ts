/**
 * Driving Score reads (`apps/docs/docs/concepts/driving-score.md`).
 *
 * Two indexed reads feed the pure formula in `score.ts`:
 *
 *   violations — Activity rows whose type is one of the scoring criteria and
 *     which carry a weight, matched on `(type, begin)` and `(vehicleId,
 *     begin)`. Tier and weight come from the stored `metrics`, never
 *     recomputed: a stored interval keeps the severity it was raised at even
 *     after somebody retunes the rule, so scores stay reproducible.
 *
 *   trips — Activity rows of type `trip` with a non-null `end`, for driver
 *     mileage and the "still open at period end" exclusion.
 *
 * The `metrics` predicates (weight, tier, value) are not indexed — the repo
 * removed the GIN index on purpose (see the `Activity` model comment) — but
 * they run over the indexed `(type, begin)` slice, which is thousands of
 * rows, not millions. The SQL is in `queries.ts`.
 *
 * Bounds are half-open, `[from, to)`: a violation exactly on a day boundary
 * belongs to the next bucket, and halves/days tile the period without gaps
 * or double counting.
 */

import type { PrismaClient } from '@prisma/client';
import { fetchNames } from './fetchNames.js';
import type {
  DrivingDataset,
  DrivingFetchFilter,
  FetchedTrip,
  FetchedViolation,
} from './fetchTypes.js';
import {
  type ActivityScope,
  queryTrips,
  queryViolations,
  type ViolationFilter,
  type ViolationSqlRow,
} from './queries.js';

export { fetchNames } from './fetchNames.js';
export type {
  DrivingDataset,
  DrivingFetchFilter,
  FetchedTrip,
  FetchedViolation,
} from './fetchTypes.js';
export { countViolations, UNASSIGNED_DRIVER } from './queries.js';

function num(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

const coordinate = (value: string | null) => (value == null ? null : num(value));

/**
 * One stored row as a violation, or null when it is not one.
 *
 * No weight means the interval was closed before its criterion was scored —
 * history from before the fleet switched scoring on. It is left out,
 * not counted at weight 0: a violation that costs nothing would still be a
 * count in the table, a pin on the map and a row in the feed.
 */
export function toViolation(row: ViolationSqlRow): FetchedViolation | null {
  if (row.weight == null) return null;
  return {
    id: row.id,
    vehicleId: row.vehicleId,
    driverId: row.driverId,
    type: row.type,
    severity: row.severity,
    tier: Math.trunc(num(row.tier)),
    weight: num(row.weight),
    value: num(row.value),
    distanceKm: Math.max(0, num(row.distance)),
    durationSec: Math.max(0, num(row.duration)),
    lat: coordinate(row.startLat),
    lon: coordinate(row.startLon),
    endLat: coordinate(row.endLat),
    endLon: coordinate(row.endLon),
    begin: row.begin,
    end: row.end,
    tripId: row.tripId ?? null,
  };
}

/**
 * Violations alone — the feed and the map, which have no use for mileage.
 * Empty scope or no criteria answers empty without a query.
 */
export async function fetchViolations(
  prisma: PrismaClient,
  filter: ViolationFilter
): Promise<FetchedViolation[]> {
  if (filter.vehicleIds.length === 0 || filter.criteria.length === 0) return [];
  const rows = await queryViolations(prisma, filter);
  return rows.map(toViolation).filter((v) => v !== null);
}

export async function fetchTrips(
  prisma: PrismaClient,
  scope: ActivityScope
): Promise<FetchedTrip[]> {
  if (scope.vehicleIds.length === 0) return [];
  const rows = await queryTrips(prisma, scope);
  return rows.map((row) => ({
    vehicleId: row.vehicleId,
    driverId: row.driverId,
    distanceKm: Math.max(0, num(row.distance)),
    durationSec: Math.max(0, num(row.duration)),
    begin: row.begin,
  }));
}

/** Violations, trips and names: what the summary, the days and the reports read. */
export async function fetchDrivingDataset(
  prisma: PrismaClient,
  filter: DrivingFetchFilter
): Promise<DrivingDataset> {
  if (filter.vehicleIds.length === 0 || filter.criteria.length === 0) {
    return {
      violations: [],
      trips: [],
      vehicleNames: new Map(),
      driverNames: new Map(),
      criterionNames: new Map(),
    };
  }

  const [violations, trips] = await Promise.all([
    fetchViolations(prisma, filter),
    fetchTrips(prisma, filter),
  ]);
  // Trips carry no criterion: only violations name one.
  const names = await fetchNames(prisma, [
    ...violations,
    ...trips.map((t) => ({ vehicleId: t.vehicleId, driverId: t.driverId })),
  ]);
  return { violations, trips, ...names };
}
