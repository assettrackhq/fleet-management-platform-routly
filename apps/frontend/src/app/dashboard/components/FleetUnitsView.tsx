import { useTranslation } from 'react-i18next';
import { RecordPanel, RecordTable } from '@/components/records';
import { PANEL_BESIDE_TABLE } from '@/components/records/detail';
import type { useDashboardData } from '../hooks';
import { useUnitDescriptor } from '../unitRecord';
import { FleetSummary } from './FleetSummary';
import { useUnitColumns } from './fleet-table';
import { TableFilters } from './TableFilters';

/** Mirrors the server default on `/v1/fleet/live`; only used to word the notice. */
const LIVE_LIMIT = 500;

interface FleetUnitsViewProps {
  data: ReturnType<typeof useDashboardData>;
  selectedId: string | null;
  recordId: string | null;
  panelTab: string | undefined;
  onSelect: (id: string) => void;
  onPanelTabChange: (tab: string) => void;
  onClosePanel: () => void;
}

export function FleetUnitsView({
  data,
  selectedId,
  recordId,
  panelTab,
  onSelect,
  onPanelTabChange,
  onClosePanel,
}: FleetUnitsViewProps) {
  const { t } = useTranslation();
  const {
    search,
    setSearch,
    debouncedSearch,
    stateFilter,
    setStateFilter,
    liveStates,
    liveSensors,
    isLiveTruncated,
    groupFilter,
    setGroupFilter,
    sort,
    setSort,
    page,
    setPage,
    summaryData,
    summaryLoading,
    vehiclesData,
    vehiclesLoading,
    vehiclesError,
    filteredVehicles,
    totalFiltered,
    totalPages,
    listQuery: listKey,
    refetch,
  } = data;

  const { columns: unitColumns, groups: unitGroups } = useUnitColumns(t, liveSensors, listKey);
  const isDataLoading = vehiclesLoading && !vehiclesData;
  const { descriptor: unitDescriptor, isLoading: isUnitLoading } = useUnitDescriptor(
    recordId,
    filteredVehicles,
    listKey
  );

  return (
    <main className="flex-1 overflow-auto px-4 py-4 sm:px-5">
      {/* The summary does not wait for the fleet list: it answers from
        the summary endpoint while the table below still waits. */}
      {!vehiclesError && <FleetSummary summary={summaryData} isLoading={summaryLoading} />}

      {/* The panel docks beside the table on a wide screen and sheets
        over it on a phone (see SidePanel): the table stays visible and
        narrower, arrows keep moving the selection under the panel. */}
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <RecordTable
            tableId="fleet"
            columns={unitColumns}
            groups={unitGroups}
            rows={isDataLoading ? [] : filteredVehicles}
            rowKey={(vehicle) => vehicle.id}
            sort={sort}
            // The table only ever emits keys of columns it built, which are
            // the server's sort keys by construction.
            onSortChange={(next) => setSort(next as typeof sort)}
            selectedId={selectedId}
            onSelect={(vehicle) => onSelect(vehicle.id)}
            // The chooser goes in the toolbar's own row, where it was before
            // the move: it gave that line back once already.
            filterBar={(columnChooser) => (
              <>
                <TableFilters
                  search={search}
                  onSearchChange={setSearch}
                  state={stateFilter}
                  onStateChange={setStateFilter}
                  states={liveStates}
                  group={groupFilter}
                  onGroupChange={setGroupFilter}
                  actions={columnChooser}
                />
                {isLiveTruncated && (
                  <p className="mb-2 text-xs text-muted-foreground">
                    {t('fleet.liveTruncated', { count: LIVE_LIMIT })}
                  </p>
                )}
              </>
            )}
            emptyTitle={debouncedSearch ? t('fleet.noneMatchTitle') : t('fleet.noneTitle')}
            emptyDescription={debouncedSearch ? t('fleet.noneMatchHint') : t('fleet.noneHint')}
            error={vehiclesError && !vehiclesData ? vehiclesError.message : null}
            errorTitle={t('fleet.loadFailed')}
            retryLabel={t('common.retry')}
            onRetry={() => refetch()}
            isLoading={isDataLoading}
            countText={t('fleet.listCountOf', {
              shown: filteredVehicles.length,
              total: totalFiltered,
            })}
            paging={{ mode: 'pages', page, totalPages, onPageChange: setPage }}
            previousLabel={t('common.previous')}
            nextLabel={t('common.next')}
            showColumnsLabel={t('fleet.columns')}
            showAllLabel={t('fleet.resetColumns')}
            moveUpLabel={(column) => t('fleet.moveColumnUp', { column })}
          />
        </div>
        {unitDescriptor && (
          <RecordPanel
            descriptor={unitDescriptor}
            tab={panelTab ?? 'home'}
            onTabChange={onPanelTabChange}
            onClose={onClosePanel}
            homeLabel={t('records.home')}
            expandLabel={t('records.expand')}
            windowLabel={t('records.openInNewWindow')}
            closeLabel={t('records.closePanel')}
            isLoading={isUnitLoading}
            // Pinned beside the table on a wide screen: the summary and
            // the toolbar scroll off, the record stays.
            className={PANEL_BESIDE_TABLE}
          />
        )}
      </div>
    </main>
  );
}
