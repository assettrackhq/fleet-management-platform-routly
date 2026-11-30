import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { type EventsQueryParamsInput, getEvent, getVehicleEvents } from '@/lib/api';
import { eventDetailKeys } from '@/lib/queryKeys';

/** One event, for its own page. */
export function useEvent(id: string | undefined) {
  return useQuery({
    queryKey: eventDetailKeys.detail(id),
    queryFn: () => getEvent(id as string),
    enabled: Boolean(id),
  });
}

// Query keys factory
const eventKeys = {
  all: ['events'] as const,
  lists: () => [...eventKeys.all, 'list'] as const,
  byVehicle: (vehicleId: string, params?: Omit<EventsQueryParamsInput, 'vehicleId'>) =>
    [...eventKeys.lists(), 'vehicle', vehicleId, params] as const,
};

/**
 * Hook to fetch events for a specific vehicle
 */
export function useVehicleEvents(
  vehicleId: string | undefined,
  params: Omit<EventsQueryParamsInput, 'vehicleId'> = {}
) {
  return useQuery({
    queryKey: eventKeys.byVehicle(vehicleId!, params),
    queryFn: () => getVehicleEvents(vehicleId!, params),
    enabled: !!vehicleId,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
  });
}
