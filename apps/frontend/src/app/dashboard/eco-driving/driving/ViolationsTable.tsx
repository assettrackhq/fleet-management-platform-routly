import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { RecordTable } from '@/components/records';
import { useRecordTableLabels } from '@/components/records/detail';
import { cn } from '@/lib/utils';
import type { FlatViolation } from '@/lib/violationFormat';
import { TableTitle } from './TableCard';
import { buildViolationColumns, VIOLATIONS_TABLE_ID } from './violationColumns';

interface ViolationsTableProps {
  rows: FlatViolation[];
  colorBySlug: Map<string, number>;
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  isFetching: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

/**
 * Newest-first violation feed as a record table: a row opens the
 * violation in the panel beside the board, where Map replays the moment.
 * Which columns show is kept in the user's preferences, like every record
 * table's.
 */
export function ViolationsTable({
  rows,
  colorBySlug,
  hasMore,
  isLoadingMore,
  onLoadMore,
  isFetching,
  selectedId,
  onSelect,
}: ViolationsTableProps) {
  const { t } = useTranslation();
  const labels = useRecordTableLabels();
  const columns = useMemo(() => buildViolationColumns(t, colorBySlug), [t, colorBySlug]);

  return (
    <div className={cn('transition-opacity', isFetching && 'opacity-60')}>
      <RecordTable
        tableId={VIOLATIONS_TABLE_ID}
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        sort={null}
        onSortChange={() => undefined}
        selectedId={selectedId}
        onSelect={(row) => onSelect(selectedId === row.id ? null : row.id)}
        filterBar={(chooser) => <TableTitle title={t('driving.violationsLog')} actions={chooser} />}
        emptyTitle={t('driving.noData')}
        errorTitle={t('driving.loadFailed')}
        countText={t('common.totalCount', { count: rows.length })}
        fill
        paging={{ mode: 'infinite', hasMore, onReachEnd: onLoadMore, loadingMore: isLoadingMore }}
        {...labels}
      />
    </div>
  );
}
