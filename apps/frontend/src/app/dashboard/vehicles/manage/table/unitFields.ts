import type { RecordSort } from '@/components/records';
import type { UnitRow } from '../panel/types';

/** Who drives it now: the open assignment first, the default pairing next. */
export const driverOf = (row: UnitRow) => row.currentDriver?.name ?? row.driver?.name ?? null;

/** What each sortable column orders by. */
const SORT_VALUE: Record<string, (row: UnitRow) => string | number | null> = {
  name: (row) => row.name,
  plateNumber: (row) => row.plateNumber,
  group: (row) => row.group?.name ?? null,
  deviceType: (row) => row.deviceType ?? null,
  ident: (row) => row.ident ?? null,
  assetClass: (row) => row.assetClass ?? 'POWERED',
  driver: driverOf,
  sensors: (row) => row.sensorCount ?? 0,
  lastMessage: (row) => row.lastPosition?.timestamp ?? null,
  isActive: (row) => (row.isActive ? 1 : 0),
};

/**
 * The whole fleet is loaded, so ordering runs here over all of it rather than
 * over a page. Empty values go last in either direction: a unit that never
 * reported is not the most recent one.
 */
export function sortUnits(rows: UnitRow[], sort: RecordSort): UnitRow[] {
  const read = SORT_VALUE[sort.field] ?? SORT_VALUE.name;
  const dir = sort.direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = read(a);
    const y = read(b);
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
    return String(x).localeCompare(String(y), undefined, { numeric: true }) * dir;
  });
}

/** Case-insensitive match on name, plate, IMEI, group and driver. */
export function matchesSearch(row: UnitRow, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [row.name, row.plateNumber, row.ident, row.group?.name, driverOf(row)].some((value) =>
    value?.toLowerCase().includes(needle)
  );
}
