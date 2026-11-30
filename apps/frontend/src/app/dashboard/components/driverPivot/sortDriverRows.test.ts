import { describe, expect, it } from 'vitest';
import type { DriverRow } from './types';
import { sortDriverRows } from './useDriverRows';

const rows: DriverRow[] = [
  { id: 'a', name: 'Bea', vehicleId: 'veh-1', since: '2026-10-07T08:00:00.000Z' },
  { id: 'b', name: 'Anna' },
  { id: 'c', name: 'Cleo', vehicleId: 'veh-2', since: '2026-10-07T06:00:00.000Z' },
  { id: 'd', name: 'Dora', vehicleId: 'veh-3' },
];

const ids = (list: DriverRow[]) => list.map((row) => row.id);

describe('sortDriverRows', () => {
  it('orders by name both ways', () => {
    expect(ids(sortDriverRows(rows, { field: 'name', direction: 'asc' }))).toEqual([
      'b',
      'a',
      'c',
      'd',
    ]);
    expect(ids(sortDriverRows(rows, { field: 'name', direction: 'desc' }))).toEqual([
      'd',
      'c',
      'a',
      'b',
    ]);
  });

  it('orders by assignment start, then static pairings, then drivers not driving', () => {
    expect(ids(sortDriverRows(rows, { field: 'since', direction: 'asc' }))).toEqual([
      'c',
      'a',
      'd',
      'b',
    ]);
    expect(ids(sortDriverRows(rows, { field: 'since', direction: 'desc' }))).toEqual([
      'a',
      'c',
      'd',
      'b',
    ]);
  });
});
