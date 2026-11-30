import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  bulkClassifyTrips,
  type CreateExpenseInput,
  createExpense,
  deleteExpense,
  exportTrips,
  getTrip,
  getTrips,
  getTripsSummary,
  type TripsQueryParams,
  type TripType,
  type UpdateTripInput,
  updateTrip,
} from '@/lib/api';
import { STALE_SHORT_MS } from '@/lib/constants';
import { toDateInputValue } from '@/lib/dates';
import { downloadBlobFile } from '@/lib/download';
import { makeCrudKeys } from './queryKeys';

// Query keys factory
export const tripKeys = {
  ...makeCrudKeys<TripsQueryParams>('trips'),
  infinite: (params: Omit<TripsQueryParams, 'cursor'>) =>
    ['trips', 'list', params, 'infinite'] as const,
  summary: (params: unknown) => ['trips', 'summary', params] as const,
};

/**
 * Hook to fetch the first page of the trips list (`limit` rows, newest first by default)
 */
export function useTrips(params: TripsQueryParams = {}) {
  return useQuery({
    queryKey: tripKeys.list(params),
    queryFn: () => getTrips(params),
    placeholderData: keepPreviousData,
    staleTime: STALE_SHORT_MS,
  });
}

/**
 * The logbook as one list that grows as it is scrolled: page after page of
 * the same query, under the list key so a trip edit that invalidates the
 * lists refreshes this one too.
 */
export function useInfiniteTrips(params: Omit<TripsQueryParams, 'cursor'> = {}) {
  return useInfiniteQuery({
    queryKey: tripKeys.infinite(params),
    queryFn: ({ pageParam }) => getTrips({ ...params, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: ({ nextCursor }) => nextCursor ?? undefined,
    placeholderData: keepPreviousData,
    staleTime: STALE_SHORT_MS,
  });
}

/**
 * Hook to fetch single trip with track and expenses
 */
/** Totals for the trips that started in a window, optionally for one vehicle. */
export function useTripsSummary(
  params: {
    from: string;
    to: string;
    vehicleId?: string;
    vehicleIds?: string[];
    tripTypes?: TripType[];
    driverId?: string;
    groupId?: string;
    minDistance?: number;
  },
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: tripKeys.summary(params),
    queryFn: () => getTripsSummary(params),
    placeholderData: keepPreviousData,
    staleTime: STALE_SHORT_MS,
    enabled: options?.enabled ?? true,
  });
}

export function useTrip(id: string | undefined, sensorStats?: string[]) {
  // Under the detail key, so everything that invalidates the trip reaches it.
  const stats = sensorStats?.length ? sensorStats : undefined;
  return useQuery({
    queryKey: stats ? [...tripKeys.detail(id!), { sensorStats: stats }] : tripKeys.detail(id!),
    queryFn: () => getTrip(id!, stats),
    enabled: !!id,
    staleTime: STALE_SHORT_MS,
  });
}

/**
 * Hook to update trip metadata
 */
export function useUpdateTrip() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTripInput }) => updateTrip(id, data),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: tripKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: tripKeys.lists() });
    },
  });
}

/**
 * Set one type on up to 100 trips at once. The route fails whole when any id
 * is unknown or out of reach, so the list refreshes from the server rather
 * than patching rows optimistically.
 */
export function useBulkClassifyTrips() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ tripIds, tripType }: { tripIds: string[]; tripType: TripType }) =>
      bulkClassifyTrips(tripIds, tripType),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: tripKeys.lists() });
    },
  });
}

/**
 * Hook to create expense
 */
export function useCreateExpense() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ tripId, data }: { tripId: string; data: CreateExpenseInput }) =>
      createExpense(tripId, data),
    onSuccess: (_, { tripId }) => {
      queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}

/**
 * Hook to delete expense
 */
export function useDeleteExpense() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ tripId, expenseId }: { tripId: string; expenseId: string }) =>
      deleteExpense(tripId, expenseId),
    onSuccess: (_, { tripId }) => {
      queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
    },
  });
}

/**
 * Hook to export trips to CSV or PDF.
 *
 * The filename follows the requested format: the mutation caller picks it,
 * so the success handler reads it back off the variables rather than
 * assuming CSV.
 */
export function useExportTrips() {
  return useMutation({
    mutationFn: (params: Parameters<typeof exportTrips>[0]) => exportTrips(params),
    onSuccess: (blob, params) => {
      const extension = params.format === 'pdf' ? 'pdf' : 'csv';
      downloadBlobFile(blob, `trips_export_${toDateInputValue(new Date())}.${extension}`);
    },
  });
}
