import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { tripsApi } from '@/api';
import type { TripsQueryParams, UpdateTripParams } from '@/types';

// Query keys
export const tripKeys = {
  all: ['trips'] as const,
  lists: () => [...tripKeys.all, 'list'] as const,
  list: (params?: TripsQueryParams) => [...tripKeys.lists(), params] as const,
  details: () => [...tripKeys.all, 'detail'] as const,
  detail: (id: string) => [...tripKeys.details(), id] as const,
};

// Trips list hook. `enabled` is off while the screen asking is not on screen:
// native tabs mount all four at launch.
export function useTrips(params?: TripsQueryParams, enabled = true) {
  return useQuery({
    queryKey: tripKeys.list(params),
    queryFn: () => tripsApi.getAll(params),
    staleTime: 60 * 1000, // 1 minute
    enabled,
  });
}

/** The detail response — track and expenses included. */
export function useTrip(id: string) {
  return useQuery({
    queryKey: tripKeys.detail(id),
    queryFn: () => tripsApi.getById(id),
    enabled: !!id,
  });
}

// Update trip mutation
export function useUpdateTrip() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTripParams }) => tripsApi.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: tripKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: tripKeys.lists() });
    },
  });
}
