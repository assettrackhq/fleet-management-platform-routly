import { useQuery } from '@tanstack/react-query';
import { vehiclesApi } from '@/api';
import { POLL, STALE } from '@/lib/polling';

/**
 * Fleet data.
 *
 * These hooks do not also copy every response into a Zustand store: that would
 * be two caches, one of them write-only, and the stale copy would survive a
 * sign-out. React Query holds the server's data; the stores are for
 * what the user chooses.
 */

// Query keys
const vehicleKeys = {
  all: ['vehicles'] as const,
  lists: () => [...vehicleKeys.all, 'list'] as const,
  details: () => [...vehicleKeys.all, 'detail'] as const,
  detail: (id: string) => [...vehicleKeys.details(), id] as const,
  todayTrack: (id: string) => [...vehicleKeys.detail(id), 'track', 'today'] as const,
};

/**
 * The whole fleet, for the screen that draws all of it at once.
 *
 * See `vehiclesApi.getEvery` for why the fleet screen cannot make do with one page.
 */
export function useWholeFleet() {
  return useQuery({
    queryKey: [...vehicleKeys.lists(), 'every'] as const,
    queryFn: () => vehiclesApi.getEvery(),
    staleTime: STALE.fleet,
    refetchInterval: POLL.fleet,
  });
}

// Single vehicle hook
export function useVehicle(id: string) {
  return useQuery({
    queryKey: vehicleKeys.detail(id),
    queryFn: () => vehiclesApi.getById(id),
    enabled: !!id,
    staleTime: STALE.vehicle,
    refetchInterval: POLL.vehicle,
  });
}

// Today's track hook
export function useVehicleTodayTrack(id: string) {
  return useQuery({
    queryKey: vehicleKeys.todayTrack(id),
    queryFn: () => vehiclesApi.getTodayTrack(id),
    enabled: !!id,
    staleTime: STALE.notifications,
  });
}
