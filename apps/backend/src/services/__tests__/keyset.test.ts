import { describe, expect, it } from 'vitest';
import {
  decodeSortCursor,
  encodeSortCursor,
  type KeysetSort,
  keysetSortOrderBy,
  keysetSortPage,
  keysetSortWhere,
} from '../keyset.js';
import { olderThan } from '../records/timelineCursor.js';

const byDistance: KeysetSort = { key: 'distance', column: 'distanceM', dir: 'asc', kind: 'number' };
const byStart: KeysetSort = { key: 'startTime', column: 'begin', dir: 'desc', kind: 'date' };

describe('sort-aware keyset', () => {
  it('round-trips a cursor of each kind', () => {
    expect(decodeSortCursor(encodeSortCursor(byDistance, 1200, 'a'), byDistance)).toEqual({
      value: 1200,
      id: 'a',
    });
    const at = new Date('2026-01-02T03:04:05.000Z');
    expect(decodeSortCursor(encodeSortCursor(byStart, at, 'b'), byStart)).toEqual({
      value: at,
      id: 'b',
    });
  });

  it('refuses a cursor made under another sort, or a malformed one', () => {
    const cursor = encodeSortCursor(byDistance, 5, 'a');
    expect(() => decodeSortCursor(cursor, byStart)).toThrow(/Invalid cursor/);
    expect(() => decodeSortCursor('not-a-cursor', byStart)).toThrow(/Invalid cursor/);
  });

  it('is empty without a cursor', () => {
    expect(keysetSortWhere(undefined, byStart)).toEqual({});
  });

  it('continues in the direction of the sort, with the bound', () => {
    expect(keysetSortWhere(encodeSortCursor(byDistance, 5, 'a'), byDistance)).toEqual({
      distanceM: { gte: 5 },
      OR: [{ distanceM: { gt: 5 } }, { distanceM: 5, id: { gt: 'a' } }],
    });
    expect(keysetSortOrderBy(byStart)).toEqual([{ begin: 'desc' }, { id: 'desc' }]);
  });

  it('cuts the extra row and cursors the last one returned', () => {
    const rows = [
      { id: 'a', d: 1 },
      { id: 'b', d: 2 },
      { id: 'c', d: 3 },
    ];
    const page = keysetSortPage(rows, 2, byDistance, (r) => r.d);
    expect(page.data).toHaveLength(2);
    expect(decodeSortCursor(page.nextCursor ?? '', byDistance)).toEqual({ value: 2, id: 'b' });
    expect(keysetSortPage(rows, 3, byDistance, (r) => r.d).nextCursor).toBeNull();
  });
});

describe('olderThan', () => {
  it('bounds the column so the index scan starts at the cursor', () => {
    const at = '2026-01-01T00:00:00.000Z';
    expect(olderThan({ at, id: 'x' }, '', 'createdAt')).toMatchObject({
      createdAt: { lte: new Date(at) },
    });
  });
});
