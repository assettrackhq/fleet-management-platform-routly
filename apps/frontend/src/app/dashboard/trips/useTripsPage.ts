import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { recordListQuery, useRecordColumns } from '@/components/records';
import { requestedSensorStats } from '@/components/records/detail';
import { useExportTrips, useInfiniteTrips, useUpdateTrip } from '@/hooks';
import type { ExportFormat, TripType } from '@/lib/api';
import { toIsoRange } from '@/lib/dates';
import { buildTripColumns, tripsSpanDays, useTripColumns } from './components';
import { TRIPS_TABLE_ID, type TripColumnDeps, type TripLayout } from './types';
import { selectionScope, useTripFilters } from './useTripFilters';
import { useTripSelection } from './useTripSelection';
import { useTripsTotals } from './useTripsTotals';

/**
 * Inert row wiring for reading which columns are on screen. Visibility hangs
 * on keys and defaults alone, and the real wiring needs the rows, which need
 * the query that asks whether to score them.
 */
const NO_ROWS: TripColumnDeps = {
  listKey: '',
  onTypeChange: () => undefined,
  selectedIds: new Set(),
  onToggleSelect: () => undefined,
  onToggleSelectPage: () => undefined,
  pageIds: [],
  withDate: false,
};

/**
 * Everything the trips page holds: URL-backed filters and order, the
 * infinite list under them, the bulk selection, and the footer totals.
 */
export function useTripsPage() {
  const { t } = useTranslation();
  const [layout, setLayout] = useState<TripLayout>('table');
  const keyColumns = useMemo(() => buildTripColumns(t, NO_ROWS), [t]);
  const { visibleKeys } = useRecordColumns(TRIPS_TABLE_ID, keyColumns);
  const { filters, setFilters, sort, setSort, queryParams } = useTripFilters({
    withScore: visibleKeys.includes('score'),
  });

  // Sensor columns on screen are what the server computes; kept out of
  // `queryParams`, which is also the list a full page walks.
  const sensorStats = useMemo(() => requestedSensorStats(visibleKeys), [visibleKeys]);
  const { data, isLoading, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteTrips(sensorStats.length > 0 ? { ...queryParams, sensorStats } : queryParams);
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage]);
  const trips = useMemo(() => data?.pages.flatMap((page) => page.data) ?? [], [data]);
  const pageIds = useMemo(() => trips.map((trip) => trip.id), [trips]);
  const withDate = useMemo(() => tripsSpanDays(trips), [trips]);
  // A new filter set is a new list (see the hook); re-sorting is not, and
  // loading another page is not either.
  const { selectedIds, toggleSelect, toggleSelectPage, clearSelection } = useTripSelection(
    selectionScope(filters),
    pageIds
  );

  const updateTrip = useUpdateTrip();
  const exportTrips = useExportTrips();

  const handleTypeChange = useCallback(
    async (tripId: string, tripType: TripType) => {
      try {
        await updateTrip.mutateAsync({ id: tripId, data: { tripType } });
        toast.success(t('trips.typeUpdated'));
      } catch {
        toast.error(t('trips.typeUpdateFailed'));
      }
    },
    [updateTrip, t]
  );

  const hasRange = Boolean(filters.from && filters.to);
  const exportRange = useMemo(
    () => (filters.from && filters.to ? toIsoRange(filters.from, filters.to) : null),
    [filters.from, filters.to]
  );
  const exportFilters = useMemo(
    () => ({
      vehicleIds: filters.vehicleIds.length > 0 ? filters.vehicleIds : undefined,
      tripTypes: filters.tripTypes.length > 0 ? filters.tripTypes : undefined,
      driverId: filters.driverId ?? undefined,
      groupId: filters.groupId ?? undefined,
      minDistance: filters.minDistance ?? undefined,
    }),
    [filters]
  );

  // The list a full page walks with previous/next: these filters and this
  // order, which the server reads back past the pages loaded here.
  const listKey = useMemo(() => recordListQuery(queryParams), [queryParams]);

  // Built here, not in the page: the row link carries `listKey`, and a page
  // re-deriving it passed a placeholder instead, so every row linked to
  // `?list=` and the full page read that as no list to walk at all.
  const columnDeps = useMemo<TripColumnDeps>(
    () => ({
      listKey,
      onTypeChange: handleTypeChange,
      selectedIds,
      onToggleSelect: toggleSelect,
      onToggleSelectPage: toggleSelectPage,
      pageIds,
      withDate,
    }),
    [listKey, handleTypeChange, selectedIds, toggleSelect, toggleSelectPage, pageIds, withDate]
  );

  // The export writes what the table shows: its visible columns in their
  // order, sorted as it is. The server drops keys it cannot export.
  const { columns: tripColumns, groups: tripGroups } = useTripColumns(t, columnDeps);
  const exportView = useMemo(
    () => ({
      ...exportFilters,
      sort: queryParams.sort,
      dir: queryParams.dir,
      columns: visibleKeys,
    }),
    [exportFilters, queryParams.sort, queryParams.dir, visibleKeys]
  );

  // `ExportControl` is given `['csv', 'pdf']`, so `xlsx` never arrives; the
  // guard is what narrows the shared component's wider format union down to
  // the two this endpoint serves.
  const handleExport = async (format: ExportFormat) => {
    if (!exportRange || format === 'xlsx') return;
    return exportTrips.mutateAsync({ ...exportRange, ...exportView, format });
  };

  // Footer totals follow the same filters as the rows. Without a range the
  // summary endpoint has nothing to total, so there is no footer either.
  const { footerTotals, total } = useTripsTotals(exportRange, exportFilters);

  return {
    filters,
    setFilters,
    sort,
    setSort,
    layout,
    setLayout,
    trips,
    total,
    columnDeps,
    tripColumns,
    tripGroups,
    listKey,
    isLoading,
    error,
    refetch,
    loadMore,
    hasNextPage,
    isFetchingNextPage,
    handleTypeChange,
    hasRange,
    exportRange,
    exportView,
    handleExport,
    selectedIds,
    clearSelection,
    toggleSelect,
    toggleSelectPage,
    footerTotals,
  };
}
