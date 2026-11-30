import { describe, expect, it } from 'vitest';
import {
  JOURNAL_SORTS,
  type JournalDir,
  recordOrderBy,
  recordSort,
  recordSortPresent,
} from '../records.sort.js';

const DIRS: JournalDir[] = ['asc', 'desc'];

describe('journal sorts', () => {
  it('does not offer the vehicle, a name on a joined table', () => {
    expect([...JOURNAL_SORTS]).not.toContain('vehicle');
  });

  it('pages and exports in a total order ending on the id, in the sort direction', () => {
    for (const sort of JOURNAL_SORTS) {
      for (const dir of DIRS) {
        expect(recordOrderBy(sort, dir).at(-1), `${sort}/${dir}`).toEqual({ id: dir });
      }
    }
  });

  it('leads the export with the requested column, nulls last on the nullable ones', () => {
    expect(recordOrderBy('performedAt', 'asc')[0]).toEqual({ performedAt: 'asc' });
    expect(recordOrderBy('service', 'desc')[0]).toEqual({ name: 'desc' });
    expect(recordOrderBy('odometer', 'desc')[0]).toEqual({
      odometerMeters: { sort: 'desc', nulls: 'last' },
    });
    expect(recordOrderBy('cost', 'asc')[0]).toEqual({ cost: { sort: 'asc', nulls: 'last' } });
  });

  it('asks nullable sort columns to be present, and the required ones for nothing', () => {
    expect(recordSortPresent(recordSort('performedAt', 'desc'))).toEqual({});
    expect(recordSortPresent(recordSort('service', 'asc'))).toEqual({});
    expect(recordSortPresent(recordSort('engineHours', 'asc'))).toEqual({
      engineSeconds: { not: null },
    });
    expect(recordSortPresent(recordSort('performer', 'asc'))).toEqual({ vendor: { not: null } });
  });
});
