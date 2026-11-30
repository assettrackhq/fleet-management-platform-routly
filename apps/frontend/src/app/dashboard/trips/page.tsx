import { useNavigate, useSearch } from '@tanstack/react-router';
import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ExportControl } from '@/components/ExportControl';
import { FilterBar } from '@/components/FilterBar';
import {
  type RecordHost,
  RecordHostContext,
  RecordPanel,
  type RecordSort,
  RecordTable,
} from '@/components/records';
import { PANEL_BESIDE_TABLE } from '@/components/records/detail';
import { Button, PageBody, PageHeader, PageShell } from '@/components/ui';
import { type RecordSearch, recordSearch } from '../recordSearch';
import { TripBulkBar, TripFilters, TripLayoutToggle, TripList } from './components';
import { useTripDescriptor } from './tripRecord';
import { countTripFilters, NO_TRIP_FILTERS, TRIPS_TABLE_ID } from './types';
import { useTripsPage } from './useTripsPage';

export default function TripsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const page = useTripsPage();

  // `?record=` is the one source of truth for what the panel is open on, so a
  // shared link arrives with the row highlighted; a second copy in component
  // state left a deep link showing the panel over an unmarked table.
  const { record: recorded, tab: panelTab } = useSearch({
    from: '/_authenticated/dashboard/trips/',
  });
  const selectedId = recorded ?? null;
  const openRecord = (record: string | null) =>
    void navigate({
      search: ((previous: RecordSearch) => recordSearch(previous, record)) as never,
      replace: true,
    });
  const handleSelect = (id: string) => openRecord(selectedId === id ? null : id);

  const { descriptor: tripDescriptor, isLoading: isTripLoading } = useTripDescriptor(
    selectedId,
    page.trips,
    page.listKey
  );
  const closePanel = () => openRecord(null);
  // A trip named inside the panel opens in it; vehicles and drivers have no
  // panel here and go to their own pages.
  const recordHost: RecordHost = {
    open: (type, id) => {
      if (type !== 'trip') return false;
      openRecord(id);
      return true;
    },
  };

  const setSort = (next: RecordSort) => page.setSort(next);

  return (
    <RecordHostContext.Provider value={recordHost}>
      <PageShell>
        <PageBody fill>
          <PageHeader
            title={t('trips.title')}
            description={
              page.total === null ? undefined : t('common.totalCount', { count: page.total })
            }
            actions={
              <>
                <ExportControl
                  formats={['csv', 'pdf']}
                  onExport={page.handleExport}
                  disabled={!page.hasRange}
                  exportLabel={t('common.export')}
                  successMessage={t('trips.exportDone')}
                  errorMessage={t('trips.exportFailed')}
                  title={!page.hasRange ? t('trips.selectRange') : t('trips.exportHint')}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => page.refetch()}
                  aria-label={t('trips.refresh')}
                >
                  <RefreshCw className={`h-4 w-4 ${page.isLoading ? 'animate-spin' : ''}`} />
                </Button>
              </>
            }
          />

          <FilterBar
            activeCount={countTripFilters(page.filters)}
            onReset={() => page.setFilters(NO_TRIP_FILTERS)}
            filters={<TripFilters filters={page.filters} onChange={page.setFilters} />}
          />

          {/* Only beside the table: the day layout has no checkboxes, so a
            selection left actionable there acts on rows nothing shows. */}
          {page.layout === 'table' && (
            <TripBulkBar
              selectedIds={[...page.selectedIds]}
              onClear={page.clearSelection}
              range={page.exportRange}
              exportFilters={page.exportView}
            />
          )}

          {page.layout === 'table' ? (
            <div className="flex items-start gap-4">
              <div className="min-w-0 flex-1">
                <RecordTable
                  tableId={TRIPS_TABLE_ID}
                  columns={page.tripColumns}
                  groups={page.tripGroups}
                  rows={page.isLoading ? [] : page.trips}
                  rowKey={(trip) => trip.id}
                  sort={page.sort}
                  onSortChange={setSort}
                  selectedId={selectedId}
                  onSelect={(trip) => handleSelect(trip.id)}
                  filterBar={(columnChooser) => (
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <TripLayoutToggle layout={page.layout} onChange={page.setLayout} />
                      {columnChooser}
                    </div>
                  )}
                  emptyTitle={t('trips.notFound')}
                  error={page.error && page.trips.length === 0 ? page.error.message : null}
                  errorTitle={t('trips.loadFailed')}
                  retryLabel={t('common.retry')}
                  onRetry={() => page.refetch()}
                  isLoading={page.isLoading}
                  footerExtra={
                    page.footerTotals ? (
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {page.footerTotals}
                      </p>
                    ) : null
                  }
                  countText={
                    page.total === null
                      ? t('trips.listCountShown', { count: page.trips.length })
                      : t('trips.listCountOf', { shown: page.trips.length, total: page.total })
                  }
                  paging={{
                    mode: 'infinite',
                    hasMore: page.hasNextPage,
                    onReachEnd: page.loadMore,
                    loadingMore: page.isFetchingNextPage,
                  }}
                  previousLabel={t('common.previous')}
                  nextLabel={t('common.next')}
                  showColumnsLabel={t('fleet.columns')}
                  showAllLabel={t('fleet.resetColumns')}
                  moveUpLabel={(column) => t('fleet.moveColumnUp', { column })}
                />
              </div>
              {tripDescriptor && (
                <RecordPanel
                  descriptor={tripDescriptor}
                  tab={panelTab ?? 'home'}
                  onTabChange={(tab) => {
                    void navigate({
                      search: ((previous: Record<string, unknown>) => ({
                        ...previous,
                        tab: tab === 'home' ? undefined : tab,
                      })) as never,
                      replace: true,
                    });
                  }}
                  onClose={closePanel}
                  homeLabel={t('records.home')}
                  expandLabel={t('records.expand')}
                  windowLabel={t('records.openInNewWindow')}
                  closeLabel={t('records.closePanel')}
                  isLoading={isTripLoading}
                  className={PANEL_BESIDE_TABLE}
                />
              )}
            </div>
          ) : (
            <>
              <div className="mb-3 flex items-center justify-between gap-2">
                <TripLayoutToggle layout={page.layout} onChange={page.setLayout} />
              </div>
              <TripList
                trips={page.trips}
                isLoading={page.isLoading}
                hasMore={page.hasNextPage}
                isLoadingMore={page.isFetchingNextPage}
                onLoadMore={page.loadMore}
                onTypeChange={page.handleTypeChange}
              />
            </>
          )}
        </PageBody>
      </PageShell>
    </RecordHostContext.Provider>
  );
}
