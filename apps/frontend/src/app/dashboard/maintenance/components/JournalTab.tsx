import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { FilterBar } from '@/components/FilterBar';
import type { RecordEditing } from '@/components/maintenance/MaintenanceRecordHome';
import { DeleteConfirmModal } from '@/components/ui';
import { useBulkDeleteMaintenanceRecords, useInfiniteMaintenanceRecords } from '@/hooks';
import { useIsNarrow } from '@/hooks/useMediaQuery';
import type { MaintenancePlanView } from '@/lib/api';
import { JournalBulkActions } from './JournalBulkActions';
import { JournalExport } from './JournalExport';
import { JournalFilters, JournalSearch } from './JournalFilters';
import { type JournalPanelState, JournalTable } from './JournalTable';
import { JournalEmptyActions, JournalSparseHint } from './JournalWiden';
import { useJournalExport } from './useJournalExport';
import { useJournalFilters } from './useJournalFilters';
import { useJournalSelection } from './useJournalSelection';
import { widerPresets } from './widerPresets';

const PAGE_SIZE = 100;
/** At or below this many rows a short period reads as sparse. */
const SPARSE_AT = 5;

interface JournalTabProps {
  plans: MaintenancePlanView[];
  canEdit: boolean;
  /** The row open in the record panel; the host keeps it (the URL, or state). */
  panel: JournalPanelState;
  editing: RecordEditing;
  /** Pins the journal to one vehicle: its page has no vehicle to choose. */
  vehicleId?: string;
  /** Opens the new-record form; given to those who may edit. */
  onLogWork?: () => void;
}

/**
 * The journal: what was done, with period presets, filters, paging by cursor,
 * multi-select bulk delete and a file export of exactly what the filters show.
 */
export function JournalTab({
  plans,
  canEdit,
  panel,
  editing,
  vehicleId: pinnedVehicleId,
  onLogWork,
}: JournalTabProps) {
  const { t } = useTranslation();
  const {
    preset,
    custom,
    vehicleId,
    planId,
    performer,
    activeCount,
    reset,
    range,
    sort,
    cut,
    query,
    handleSort,
    onPreset,
    onCustom,
    onVehicle,
    onPlan,
    onPerformer,
  } = useJournalFilters(pinnedVehicleId);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const isNarrow = useIsNarrow();
  const search = <JournalSearch value={performer} onChange={onPerformer} />;

  const recordsQuery = useInfiniteMaintenanceRecords({ ...query, limit: PAGE_SIZE });
  const bulkDelete = useBulkDeleteMaintenanceRecords();
  const exportControls = useJournalExport(query, range.to);

  const rows = useMemo(
    () => recordsQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [recordsQuery.data]
  );
  const { fetchNextPage } = recordsQuery;
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage]);
  const {
    selected,
    toggle,
    toggleAll,
    clear: clearSelection,
  } = useJournalSelection(JSON.stringify(cut), rows);

  const remove = async () => {
    try {
      await bulkDelete.mutateAsync([...selected]);
      clearSelection();
      setConfirmingDelete(false);
      toast.success(t('maintenance.recordsDeleted'));
    } catch {
      toast.error(t('maintenance.deleteRecordsFailed'));
    }
  };

  const bulkActions = canEdit && selected.size > 0 && (
    <JournalBulkActions count={selected.size} onDelete={() => setConfirmingDelete(true)} />
  );
  const canWiden = widerPresets(preset).length > 0;
  // A few rows in a short period is a prompt to look wider, not a screen to leave blank.
  const isSparse =
    !recordsQuery.isLoading &&
    !recordsQuery.hasNextPage &&
    rows.length > 0 &&
    rows.length <= SPARSE_AT &&
    canWiden;

  return (
    <div className="flex flex-col">
      <JournalTable
        toolbar={(chooser) => (
          <>
            <FilterBar
              activeCount={activeCount}
              onReset={reset}
              search={isNarrow ? search : undefined}
              filters={
                <JournalFilters
                  preset={preset}
                  onPreset={onPreset}
                  custom={custom}
                  onCustom={onCustom}
                  vehicleId={vehicleId}
                  onVehicle={pinnedVehicleId ? undefined : onVehicle}
                  planId={planId}
                  onPlan={onPlan}
                  plans={plans}
                  search={isNarrow ? undefined : search}
                />
              }
              actions={
                <>
                  {chooser}
                  <JournalExport {...exportControls} />
                </>
              }
            />
            {bulkActions && (
              <div className="-mt-1 mb-3 flex flex-wrap items-center gap-2">{bulkActions}</div>
            )}
          </>
        )}
        emptyTitle={t('maintenance.noRecordsInPeriod')}
        emptyDescription={t('maintenance.noRecordsHint')}
        emptyAction={
          <JournalEmptyActions preset={preset} onPreset={onPreset} onLogWork={onLogWork} />
        }
        footerExtra={isSparse && <JournalSparseHint preset={preset} onPreset={onPreset} />}
        rows={rows}
        hasMore={recordsQuery.hasNextPage}
        loadingMore={recordsQuery.isFetchingNextPage}
        onLoadMore={loadMore}
        sort={sort}
        onSortChange={handleSort}
        selection={
          canEdit
            ? {
                selected,
                onToggle: toggle,
                onToggleAll: toggleAll,
                allSelected: rows.length > 0 && selected.size === rows.length,
              }
            : null
        }
        isLoading={recordsQuery.isLoading}
        error={recordsQuery.isError ? t('maintenance.loadFailedHint') : null}
        onRetry={() => void recordsQuery.refetch()}
        panel={panel}
        editing={editing}
      />

      <DeleteConfirmModal
        isOpen={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        onConfirm={remove}
        title={t('maintenance.deleteRecordsTitle')}
        message={t('maintenance.deleteRecordsMessage', { count: selected.size })}
        isLoading={bulkDelete.isPending}
      />
    </div>
  );
}
