import type { Prisma } from '@prisma/client';
import type { KeysetSort } from '../../services/keyset.js';

/**
 * The columns the maintenance journal orders by in the database; the export
 * takes the same set. Each is a column of `maintenance_record` with an index
 * `(organization_id, column, id)`, which is what a keyset cursor on
 * `(sort key, value, id)` needs to page at constant cost.
 *
 * Left out on purpose (#555): vehicle, a name on the joined `vehicle` table, so
 * no index on this table can serve it. The table shows the column; it does not
 * sort by it.
 */
export const JOURNAL_SORTS = [
  'performedAt',
  'service',
  'odometer',
  'engineHours',
  'performer',
  'cost',
] as const;

export type JournalSort = (typeof JOURNAL_SORTS)[number];
export type JournalDir = 'asc' | 'desc';

const COLUMNS: Record<JournalSort, Pick<KeysetSort, 'column' | 'kind'>> = {
  performedAt: { column: 'performedAt', kind: 'date' },
  service: { column: 'name', kind: 'string' },
  odometer: { column: 'odometerMeters', kind: 'number' },
  engineHours: { column: 'engineSeconds', kind: 'number' },
  performer: { column: 'vendor', kind: 'string' },
  cost: { column: 'cost', kind: 'number' },
};

/** `performedAt` and `name` are required; the other sort columns are nullable in the table. */
const NULLABLE: ReadonlySet<string> = new Set([
  'odometerMeters',
  'engineSeconds',
  'vendor',
  'cost',
]);

/** The descriptor `services/keyset.ts` pages by. */
export function recordSort(sort: JournalSort, dir: JournalDir): KeysetSort {
  return { key: sort, dir, ...COLUMNS[sort] };
}

/**
 * A null has no cursor value, so a page sorted by a nullable column lists only
 * the records that have one. A record without an odometer reading is still in
 * the default order and in the export, just not in the odometer sort.
 * note: a "no value" group at the end would need a second keyset leg, or an
 * expression index per column.
 */
export function recordSortPresent(sort: KeysetSort): Prisma.MaintenanceRecordWhereInput {
  return NULLABLE.has(sort.column) ? { [sort.column]: { not: null } } : {};
}

/**
 * Row order for the export: the sort column, nulls last, then the id in the
 * same direction (the order the list pages in, so the file matches the table).
 */
export function recordOrderBy(sort: JournalSort, dir: JournalDir) {
  const { column } = COLUMNS[sort];
  const lead = NULLABLE.has(column) ? { sort: dir, nulls: 'last' as const } : dir;
  return [{ [column]: lead }, { id: dir }] as Prisma.MaintenanceRecordOrderByWithRelationInput[];
}
