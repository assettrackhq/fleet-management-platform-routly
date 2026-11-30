/**
 * The server's journal sort keys: a column the table sorts by names one of
 * these. The route's `?sort=` validator and the request both read this list,
 * so a newly sortable column cannot be accepted by one and dropped by the
 * other.
 *
 * No `vehicle`: it is a name on another table, which no index on the journal
 * can order by (#555). The column is shown, not sortable.
 */
export const JOURNAL_SORTS = [
  'performedAt',
  'service',
  'odometer',
  'engineHours',
  'performer',
  'cost',
] as const;

type JournalSortKey = (typeof JOURNAL_SORTS)[number];

export function toJournalSort(field: string): JournalSortKey {
  return (JOURNAL_SORTS as readonly string[]).includes(field)
    ? (field as JournalSortKey)
    : 'performedAt';
}
