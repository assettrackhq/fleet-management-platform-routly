import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { getMaintenanceRecords, type RecordFilters } from '@/lib/api';
import { STALE_MEDIUM_MS } from '@/lib/constants';
import { maintenanceKeys } from './useMaintenance';

/**
 * The journal as one list that grows as it is scrolled: page after page of the
 * same query, under the records key so a write that invalidates it refreshes
 * this one too.
 */
export function useInfiniteMaintenanceRecords(filters: Omit<RecordFilters, 'cursor'> = {}) {
  return useInfiniteQuery({
    queryKey: [...maintenanceKeys.records(filters), 'infinite'] as const,
    queryFn: ({ pageParam }) => getMaintenanceRecords({ ...filters, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: ({ nextCursor }) => nextCursor ?? undefined,
    placeholderData: keepPreviousData,
    staleTime: STALE_MEDIUM_MS,
  });
}
