import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  getVehicleMessages,
  getVehicleSeries,
  getVehicleState,
  type VehicleMessagesQuery,
  type VehicleSeriesQuery,
} from '@/lib/api';

const vehicleDataKeys = {
  all: (id: string) => ['vehicles', 'detail', id, 'data'] as const,
  state: (id: string) => [...vehicleDataKeys.all(id), 'state'] as const,
  messages: (id: string, query: unknown) =>
    [...vehicleDataKeys.all(id), 'messages', query] as const,
  series: (id: string, query: unknown) => [...vehicleDataKeys.all(id), 'series', query] as const,
};

/** Never cached by the API, so polled like the live column it sits beside. */
export function useVehicleState(id: string) {
  return useQuery({
    queryKey: vehicleDataKeys.state(id),
    queryFn: () => getVehicleState(id),
    refetchInterval: 15_000,
    staleTime: 10_000,
  });
}

/** The message log, a cursor page at a time. */
export function useVehicleMessages(
  id: string,
  query: Omit<VehicleMessagesQuery, 'cursor'>,
  options?: { enabled?: boolean }
) {
  return useInfiniteQuery({
    queryKey: vehicleDataKeys.messages(id, query),
    queryFn: ({ pageParam }) =>
      getVehicleMessages(id, { ...query, ...(pageParam ? { cursor: pageParam } : {}) }),
    initialPageParam: '',
    getNextPageParam: (last) => last.page.nextCursor ?? undefined,
    enabled: options?.enabled ?? true,
  });
}

export function useVehicleSeries(
  id: string,
  query: VehicleSeriesQuery,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: vehicleDataKeys.series(id, query),
    queryFn: () => getVehicleSeries(id, query),
    enabled: options?.enabled ?? true,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}
