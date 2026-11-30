import type { DemoRecord } from './types';

/**
 * The journal's order in the demo, as the API builds it: the requested column,
 * then the id in the same direction.
 */

type Key = string | number | null;

const KEY: Record<string, (row: DemoRecord) => Key> = {
  performedAt: (row) => row.performedAt,
  service: (row) => row.name,
  odometer: (row) => row.odometerKm,
  engineHours: (row) => row.engineHours,
  performer: (row) => row.vendor,
  cost: (row) => (row.cost === null ? null : Number(row.cost)),
};

/**
 * The columns `GET /v1/maintenance/records` orders by, as the API's are: the
 * vehicle is a name on another table and is not one of them.
 */
export const RECORD_SORTS = Object.keys(KEY);

/** The export keeps rows without a value, last in either direction. */
export function orderRecords(rows: DemoRecord[], sort: string, dir: string): DemoRecord[] {
  const key = KEY[sort] ?? KEY.performedAt;
  const sign = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const [left, right] = [key(a), key(b)];
    if (left !== right) {
      if (left === null) return 1;
      if (right === null) return -1;
      return (left < right ? -1 : 1) * sign;
    }
    return (a.id < b.id ? -1 : 1) * sign;
  });
}

/** A page sorted by a column lists only the records that have a value in it, as the API does. */
export function withSortValue(rows: DemoRecord[], sort: string): DemoRecord[] {
  const key = KEY[sort] ?? KEY.performedAt;
  return rows.filter((row) => key(row) !== null);
}
