import { useCallback, useMemo } from 'react';
import { recordListQuery } from '@/components/records';
import { useFleetLive, useFleetSummary, useVehicles } from '@/hooks';
import { useAllVehicles } from '@/hooks/useAllVehicles';
import type { LiveVehicle } from '@/lib/api';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import { transformVehicles } from '@/lib/transformers';
import { formatList } from '@/lib/urlState';
import type { FleetRow } from '../components';
import { compareVehicles } from './fleetSort';
import { mergeLive } from './mergeLive';
import { todayRange } from './today';
import { useFleetQuery } from './useFleetQuery';

/**
 * @param isMapView which of the two lists is worth fetching. The full-screen
 * map has no table, so the paginated page is not fetched there; the table has
 * no map, so the whole fleet is not fetched for it — that query walks up to
 * ten pages of a hundred and refetches every minute, and nothing on the units
 * view draws it. The map takes the whole fleet because drawing it from the
 * table's page of 25 puts only those 25 vehicles on it and counts only those
 * in its legend.
 */
export function useDashboardData(isMapView = false) {
  const pageSize = DEFAULT_PAGE_SIZE;
  const {
    page,
    groupFilter,
    debouncedSearch,
    stateFilter,
    search,
    setSearch,
    setStateFilter,
    setGroupFilter,
    setPage,
    sort,
    setSort,
  } = useFleetQuery();

  const groupId = groupFilter !== 'all' ? groupFilter : undefined;

  // No period selector on a live screen: the aggregates below are today's, and
  // today is named rather than omitted — an omitted range is the server's day,
  // not the reader's. Fixed at mount, as the period selector's "today" was.
  const range = useMemo(() => todayRange(), []);

  const {
    data: summaryData,
    isLoading: summaryLoading,
    refetch: refetchSummary,
  } = useFleetSummary({ ...range, groupId });

  // One `state=a,b` for every endpoint: a system state filters by its status
  // on the server, a configured one by its open interval, any of them matches.
  const state = formatList(stateFilter);
  const filters = {
    search: debouncedSearch || undefined,
    from: range.from,
    to: range.to,
    state,
    groupId,
    sort: sort.field,
    dir: sort.direction,
  };

  // The paginated page belongs to the table; the map draws the whole fleet
  // from `useAllVehicles` below. Each is fetched only where it is drawn.
  //
  // `filters` already carries `sort`/`dir`: every column is ordered on the
  // server, driver and driving-since included, so there is no second order to
  // pass here.
  const {
    data: vehiclesData,
    isLoading: vehiclesLoading,
    error: vehiclesError,
    refetch: refetchVehicles,
  } = useVehicles({ page, limit: pageSize, ...filters }, { enabled: !isMapView });

  const {
    data: allVehiclesData,
    isLoading: mapVehiclesLoading,
    refetch: refetchAllVehicles,
  } = useAllVehicles(filters, { enabled: isMapView });

  // Current state, streamed while the socket is up (with a slow safety-net
  // poll) and polled every fifteen seconds while it is down (see `useFleetLive`).
  // Deliberately not filtered by `search`: the snapshot is joined onto rows the
  // list already narrowed, and a second search would only add a way for the two
  // to disagree.
  const { data: liveData, refetch: refetchLive } = useFleetLive({ groupId, state });

  const refetch = useCallback(() => {
    refetchSummary();
    refetchLive();
    if (isMapView) refetchAllVehicles();
    else refetchVehicles();
  }, [refetchSummary, refetchLive, refetchVehicles, refetchAllVehicles, isMapView]);

  const liveById = useMemo(() => {
    const map = new Map<string, LiveVehicle>();
    for (const vehicle of liveData?.vehicles ?? []) map.set(vehicle.id, vehicle);
    return map;
  }, [liveData]);

  const vehicles = useMemo(() => {
    if (!vehiclesData?.data) return [];
    return transformVehicles(vehiclesData.data);
  }, [vehiclesData]);

  // The live snapshot decides the status, and the position where it is newer
  // (see `mergeLive`): the maps draw these rows, so streamed moves reach them.
  const withLive = useCallback(
    (vehicle: FleetRow): FleetRow => mergeLive(vehicle, liveById.get(vehicle.id)),
    [liveById]
  );

  const { filteredVehicles, totalFiltered, totalPages } = useMemo(() => {
    // Server-ordered: resorting the page here would reshuffle it, not order it.
    const result: FleetRow[] = vehicles.map(withLive);
    const serverTotal = vehiclesData?.pagination?.total ?? 0;
    const serverTotalPages = vehiclesData?.pagination?.totalPages ?? 1;
    return { filteredVehicles: result, totalFiltered: serverTotal, totalPages: serverTotalPages };
  }, [vehicles, withLive, vehiclesData?.pagination]);

  // Sorted the same way the table is, so the list beside the map reads in the
  // same order as the one behind it.
  const mapVehicles = useMemo(() => {
    const all: FleetRow[] = transformVehicles(allVehiclesData?.data ?? []).map(withLive);
    return all.sort(
      (a, b) => compareVehicles(a, b, sort.field) * (sort.direction === 'asc' ? 1 : -1)
    );
  }, [allVehiclesData, withLive, sort]);

  return {
    liveSensors: liveData?.sensors ?? [],
    isLiveTruncated: liveData?.isTruncated ?? false,
    mapVehicles,
    mapVehiclesLoading,
    isFleetTruncated: allVehiclesData?.isTruncated ?? false,
    search,
    setSearch,
    debouncedSearch,
    stateFilter,
    setStateFilter,
    // The organization's states, for the legend and the filter.
    liveStates: liveData?.states ?? [],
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
    // The `?list=` a unit's full page walks previous/next by: this table's
    // filters and order, which the server reads back.
    listQuery: recordListQuery(filters),
    refetch,
  };
}
