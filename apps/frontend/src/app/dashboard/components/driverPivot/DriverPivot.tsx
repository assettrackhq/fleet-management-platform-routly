import { useNavigate, useSearch } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RecordPanel, type RecordSort, RecordTable } from '@/components/records';
import { PANEL_BESIDE_TABLE } from '@/components/records/detail';
import { useNow } from '@/hooks/useNow';
import { useDriverDescriptor } from '../../driverRecord';
import { type RecordSearch, recordSearch } from '../../recordSearch';
import { buildDriverColumns } from './columns';
import { useDriverRows } from './useDriverRows';

/**
 * The fleet by driver rather than by vehicle, on the same record table as
 * Units: column chooser, saved columns, `?record=` selection with the record
 * panel beside it.
 *
 * A dispatcher asking "where is Anna" should not have to know which van she
 * took this morning. The current vehicle comes from each unit's
 * `currentDriver` — the open assignment interval first, the static pairing
 * next — the same field the Units table reads.
 */
export function DriverPivot() {
  const { t } = useTranslation();
  const now = useNow();
  const navigate = useNavigate();
  const { record, tab } = useSearch({ from: '/_authenticated/dashboard/' });
  const [sort, setSort] = useState<RecordSort>({ field: 'name', direction: 'asc' });
  const { rows, total, truncated, isLoading, error, refetch } = useDriverRows(sort);
  const columns = useMemo(() => buildDriverColumns(t, now), [t, now]);
  const { descriptor, isLoading: isRecordLoading } = useDriverDescriptor(record ?? null, rows);

  // The router's search updater is typed against the union of every route's
  // params; these are this route's, and the cast is the one place the generic
  // helper cannot name them — as on the units table.
  const openRecord = (next: string | null) =>
    void navigate({
      search: ((previous: RecordSearch) => recordSearch(previous, next)) as never,
      replace: true,
    });

  return (
    <div className="flex items-start gap-4">
      <div className="min-w-0 flex-1">
        <RecordTable
          tableId="drivers"
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          sort={sort}
          onSortChange={setSort}
          selectedId={record ?? null}
          onSelect={(row) => openRecord(record === row.id ? null : row.id)}
          emptyTitle={t('fleet.noDrivers')}
          emptyDescription={t('fleet.noDriversHint')}
          error={error}
          errorTitle={t('fleet.loadFailed')}
          retryLabel={t('common.retry')}
          onRetry={() => refetch()}
          isLoading={isLoading}
          countText={
            t('fleet.listCountOf', { shown: rows.length, total }) +
            (truncated ? t('fleet.listFirstThousand') : '')
          }
          paging={{ mode: 'pages', page: 1, totalPages: 1, onPageChange: () => {} }}
          previousLabel={t('common.previous')}
          nextLabel={t('common.next')}
          showColumnsLabel={t('fleet.columns')}
          showAllLabel={t('fleet.resetColumns')}
          moveUpLabel={(column) => t('fleet.moveColumnUp', { column })}
        />
      </div>
      {descriptor && (
        <RecordPanel
          descriptor={descriptor}
          tab={tab ?? 'home'}
          onTabChange={(next) => {
            void navigate({
              search: ((previous: Record<string, unknown>) => ({
                ...previous,
                tab: next === 'home' ? undefined : next,
              })) as never,
              replace: true,
            });
          }}
          onClose={() => openRecord(null)}
          homeLabel={t('records.home')}
          expandLabel={t('records.expand')}
          windowLabel={t('records.openInNewWindow')}
          closeLabel={t('records.closePanel')}
          isLoading={isRecordLoading}
          className={`${PANEL_BESIDE_TABLE} xl:max-h-[calc(100dvh-10rem)]`}
        />
      )}
    </div>
  );
}
