import { useNavigate } from '@tanstack/react-router';
import { RefreshCw } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { type RecordSearch, recordSearch } from '@/app/dashboard/recordSearch';
import { ExportControl } from '@/components/ExportControl';
import { FilterBar } from '@/components/FilterBar';
import {
  type RecordHost,
  RecordHostContext,
  RecordPanel,
  type RecordSort,
  RecordTable,
} from '@/components/records';
import {
  PANEL_BESIDE_TABLE,
  useRecordPanelLabels,
  useRecordTableLabels,
} from '@/components/records/detail';
import { Button, PageBody, PageHeader, PageShell } from '@/components/ui';
import { useFuelEvents } from '@/hooks';
import { downloadFuelEvents, type FuelEventType } from '@/lib/api';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import { getDefaultRange, toIsoRange } from '@/lib/dates';
import { useEventTypeLabel } from '@/lib/eventLabel';
import { useUrlFilters } from '@/lib/urlState';
import {
  clearFuelEventFilters,
  countFuelEventFilters,
  FuelEventFilters,
  type FuelEventFiltersValue,
} from './components/FuelEventFilters';
import { buildFuelEventColumns, FUEL_EVENTS_TABLE_ID } from './fuelEventColumns';
import { type FuelEventSortKey, toFuelEventSort } from './fuelEventSorts';
import { useFuelEventDescriptor } from './useFuelEventDescriptor';

type FuelEventsSearch = FuelEventFiltersValue & {
  page: number;
  sort: FuelEventSortKey;
  dir: 'asc' | 'desc';
  record?: string;
  tab?: string;
};

interface FuelEventsViewProps {
  /** The events/summary switch, beside the filters. */
  views: ReactNode;
}

/**
 * The fuel section's landing: every fill and drain in the period as a record
 * table, with the event opening in the panel beside it.
 */
export function FuelEventsView({ views }: FuelEventsViewProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const typeLabel = useEventTypeLabel();
  const tableLabels = useRecordTableLabels();
  const panelLabels = useRecordPanelLabels();
  const defaults = useMemo<FuelEventsSearch>(
    () => ({ ...getDefaultRange(7), suddenOnly: false, page: 1, sort: 'timestamp', dir: 'desc' }),
    []
  );
  const [search, setSearch] = useUrlFilters(defaults);
  const { page, record, tab, sort: sortKey, dir, ...filters } = search;
  // A new filter is page one; page nine of the previous question is not a page of this one.
  const setFilters = (next: FuelEventFiltersValue) => setSearch({ ...next, page: 1 });
  const sort: RecordSort = { field: sortKey, direction: dir };
  // Another order over the same rows is still the first page of that order.
  const setSort = (next: RecordSort) =>
    setSearch({ sort: toFuelEventSort(next.field), dir: next.direction, page: 1 });

  const range = toIsoRange(filters.from, filters.to);
  const scope = {
    from: range.from,
    to: range.to,
    type: filters.type as FuelEventType | undefined,
    vehicleId: filters.vehicleId,
    groupId: filters.groupId,
    driverId: filters.driverId,
    minVolume: filters.minVolume,
    suddenOnly: filters.suddenOnly,
    sort: toFuelEventSort(sort.field),
    dir: sort.direction,
  };
  const { data, isLoading, error, refetch } = useFuelEvents({
    ...scope,
    page,
    limit: DEFAULT_PAGE_SIZE,
  });
  const rows = data?.data ?? [];
  const pagination = data?.pagination;
  const columns = useMemo(() => buildFuelEventColumns(t, typeLabel), [t, typeLabel]);

  const selectedId = record ?? null;
  const openRecord = (next: string | null) =>
    void navigate({
      search: ((previous: RecordSearch) => recordSearch(previous, next)) as never,
      replace: true,
    });
  const { descriptor, isLoading: isPanelLoading } = useFuelEventDescriptor(selectedId, rows);
  const recordHost: RecordHost = {
    open: (type, id) => {
      if (type !== 'event') return false;
      openRecord(id);
      return true;
    },
  };

  return (
    <RecordHostContext.Provider value={recordHost}>
      <PageShell>
        <PageBody fill>
          <PageHeader
            title={t('fuel.title')}
            description={t('common.totalCount', { count: pagination?.total ?? 0 })}
            actions={
              <>
                <ExportControl
                  formats={['csv', 'xlsx', 'pdf']}
                  onExport={(format) => downloadFuelEvents({ ...scope, format })}
                  exportLabel={t('common.export')}
                  successMessage={t('fuel.eventsExported')}
                  errorMessage={t('fuel.eventsExportFailed')}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => refetch()}
                  aria-label={t('fuel.refreshEvents')}
                >
                  <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                </Button>
              </>
            }
          />

          {views}

          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <RecordTable
                tableId={FUEL_EVENTS_TABLE_ID}
                columns={columns}
                rows={isLoading ? [] : rows}
                rowKey={(row) => row.id}
                sort={sort}
                onSortChange={setSort}
                selectedId={selectedId}
                onSelect={(row) => openRecord(selectedId === row.id ? null : row.id)}
                filterBar={(chooser) => (
                  <FilterBar
                    activeCount={countFuelEventFilters(filters)}
                    onReset={() => setFilters(clearFuelEventFilters(filters))}
                    actions={chooser}
                    filters={<FuelEventFilters value={filters} onChange={setFilters} />}
                  />
                )}
                emptyTitle={t('fuel.noEvents')}
                error={error ? error.message : null}
                errorTitle={t('fuel.eventsTitle')}
                onRetry={() => refetch()}
                isLoading={isLoading}
                countText={t('recordTables.fuel.countOf', {
                  shown: rows.length,
                  total: pagination?.total ?? 0,
                })}
                paging={{
                  mode: 'pages',
                  page,
                  totalPages: pagination?.totalPages ?? 1,
                  onPageChange: (next) => setSearch({ page: next }),
                }}
                {...tableLabels}
              />
            </div>
            {descriptor && (
              <RecordPanel
                descriptor={descriptor}
                tab={tab ?? 'home'}
                onTabChange={(next) => setSearch({ tab: next === 'home' ? undefined : next })}
                onClose={() => openRecord(null)}
                isLoading={isPanelLoading}
                className={PANEL_BESIDE_TABLE}
                {...panelLabels}
              />
            )}
          </div>
        </PageBody>
      </PageShell>
    </RecordHostContext.Provider>
  );
}
