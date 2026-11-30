import type { Prisma } from '@prisma/client';
import { type KeysetSort, keysetSortOrderBy } from '../../services/keyset.js';

/**
 * The columns the logbook orders by in the database; the export takes the same
 * set. Each is a column of `activity` with an index
 * `(organization_id, type, column, id)`, which is what a keyset cursor on
 * `(sort key, value, id)` needs to page at constant cost.
 *
 * Left out on purpose (#550): vehicle and driver (a name on a joined table),
 * trip type, from and to (on `trip_detail`, not `activity`) and fuel used
 * (nullable). None can be indexed with the id, or keyed by a cursor value.
 * Score and average speed are computed. The table shows these columns; it
 * does not sort by them.
 */
export const TRIP_LIST_SORTS = [
  'startTime',
  'endTime',
  'distance',
  'duration',
  'maxSpeed',
] as const;

export type TripListSort = (typeof TRIP_LIST_SORTS)[number];
export type TripListDir = 'asc' | 'desc';

const COLUMNS: Record<TripListSort, Pick<KeysetSort, 'column' | 'kind'>> = {
  startTime: { column: 'begin', kind: 'date' },
  endTime: { column: 'end', kind: 'date' },
  distance: { column: 'distanceM', kind: 'number' },
  duration: { column: 'durationS', kind: 'number' },
  maxSpeed: { column: 'maxSpeedKmh', kind: 'number' },
};

/** `begin` is required; the other sort columns are nullable in the table. */
const NULLABLE: ReadonlySet<string> = new Set(['end', 'distanceM', 'durationS', 'maxSpeedKmh']);

/** The descriptor `services/keyset.ts` pages by. */
export function tripSort(sort: TripListSort, dir: TripListDir): KeysetSort {
  return { key: sort, dir, ...COLUMNS[sort] };
}

/**
 * Trips are written with all of these (a closed trip always has an end, a
 * distance, a duration and a top speed), but the columns allow null, and a
 * null has no cursor value.
 * note: a trip row without the sorted column drops out of that sort only; a
 * CHECK on trip rows would make the filter needless.
 */
export function tripSortPresent(sort: KeysetSort): Prisma.ActivityWhereInput {
  return NULLABLE.has(sort.column) ? { [sort.column]: { not: null } } : {};
}

/** Row order: the sort column, then the id in the same direction. Total, so a page boundary never repeats or loses a row. */
export function tripOrderBy(sort: TripListSort, dir: TripListDir) {
  return keysetSortOrderBy(tripSort(sort, dir)) as Prisma.ActivityOrderByWithRelationInput[];
}
