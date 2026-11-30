import type { ReactNode } from 'react';
import { type RecordColumn, type RecordSort, RecordTable } from '@/components/records';
import { useRecordTableLabels } from '@/components/records/detail';
import { cn } from '@/lib/utils';
import { TableTitle } from './TableCard';

interface RankingTableProps<T> {
  tableId: string;
  title: string;
  columns: RecordColumn<T>[];
  /** Already in the order `sort` names: a ranking is one unpaged list, ordered here. */
  rows: T[];
  rowKey: (row: T) => string;
  /** The record open in the panel, highlighted in the ranking. */
  selectedId?: string | null;
  /** A row click opens its record in the panel beside the table. */
  onSelect?: (row: T) => void;
  sort: RecordSort;
  onSortChange: (sort: RecordSort) => void;
  emptyTitle: string;
  /** A refetch in flight: the old rows dim until the new ones land. */
  isFetching?: boolean;
  /** Under the table, e.g. "top 100 of 240". */
  footer?: ReactNode;
}

/**
 * A drivers or vehicles ranking on the record table: sortable headers, the
 * column chooser beside the title, the choice kept in the user's preferences.
 * With `onSelect`, a row opens its driver or vehicle in the record panel
 * beside the table, and the arrows travel between rows.
 */
export function RankingTable<T>({
  tableId,
  title,
  columns,
  rows,
  rowKey,
  selectedId,
  onSelect,
  sort,
  onSortChange,
  emptyTitle,
  isFetching,
  footer,
}: RankingTableProps<T>) {
  const labels = useRecordTableLabels();
  return (
    <div className={cn('transition-opacity', isFetching && 'opacity-60')}>
      <RecordTable
        tableId={tableId}
        columns={columns}
        rows={rows}
        rowKey={rowKey}
        selectedId={selectedId}
        onSelect={onSelect}
        sort={sort}
        onSortChange={onSortChange}
        filterBar={(chooser) => <TableTitle title={title} count={rows.length} actions={chooser} />}
        emptyTitle={emptyTitle}
        errorTitle={title}
        countText=""
        footerExtra={footer}
        fill
        paging={{ mode: 'infinite', hasMore: false, onReachEnd: () => undefined }}
        {...labels}
      />
    </div>
  );
}
