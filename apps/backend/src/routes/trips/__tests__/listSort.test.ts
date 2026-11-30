import { describe, expect, it } from 'vitest';
import {
  TRIP_LIST_SORTS,
  type TripListDir,
  tripOrderBy,
  tripSort,
  tripSortPresent,
} from '../listSort.js';

const DIRS: TripListDir[] = ['asc', 'desc'];

/**
 * A paged list needs a total order, and a keyset cursor needs a column it can
 * compare on: every sort is an `activity` column ending on the primary key.
 */
describe('tripOrderBy', () => {
  it('offers only columns of activity a cursor can key on', () => {
    expect([...TRIP_LIST_SORTS]).toEqual([
      'startTime',
      'endTime',
      'distance',
      'duration',
      'maxSpeed',
    ]);
  });

  it('ends every ordering on the unique primary key, in the sort direction', () => {
    for (const sort of TRIP_LIST_SORTS) {
      for (const dir of DIRS) {
        expect(tripOrderBy(sort, dir)).toEqual([
          { [tripSort(sort, dir).column]: dir },
          { id: dir },
        ]);
      }
    }
  });

  it('leads with the requested key and direction', () => {
    expect(tripOrderBy('startTime', 'desc')[0]).toEqual({ begin: 'desc' });
    expect(tripOrderBy('distance', 'asc')[0]).toEqual({ distanceM: 'asc' });
    expect(tripOrderBy('duration', 'desc')[0]).toEqual({ durationS: 'desc' });
    expect(tripOrderBy('maxSpeed', 'asc')[0]).toEqual({ maxSpeedKmh: 'asc' });
  });

  it('keeps rows with no value out of a sort on a nullable column only', () => {
    expect(tripSortPresent(tripSort('startTime', 'desc'))).toEqual({});
    expect(tripSortPresent(tripSort('distance', 'desc'))).toEqual({ distanceM: { not: null } });
  });
});
