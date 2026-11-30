import { useQuery } from '@tanstack/react-query';
import {
  createVehicle,
  deleteVehicle,
  getFleetSummary,
  getVehicle,
  getVehicles,
  getVehicleTrack,
  updateVehicle,
  type VehiclesQueryParamsInput,
} from '@/lib/api';
import { STALE_MEDIUM_MS, STALE_SHORT_MS } from '@/lib/constants';
import { createCrudHooks } from './createCrudHooks';
import { makeCrudKeys } from './queryKeys';

// Query keys factory
export const vehicleKeys = {
  ...makeCrudKeys<VehiclesQueryParamsInput>('vehicles'),
  summary: (range?: { from?: string; to?: string; groupId?: string }) =>
    ['vehicles', 'summary', range?.from, range?.to, range?.groupId] as const,
  track: (id: string, range: { from: string; to: string }) =>
    [...vehicleKeys.detail(id), 'track', range.from, range.to] as const,
};

const vehiclesCrud = createCrudHooks({
  keys: vehicleKeys,
  listFn: getVehicles,
  detailFn: getVehicle,
  createFn: createVehicle,
  updateFn: updateVehicle,
  deleteFn: deleteVehicle,
  listOptions: { staleTime: STALE_SHORT_MS, refetchInterval: STALE_MEDIUM_MS },
  detailOptions: { staleTime: STALE_SHORT_MS, refetchInterval: STALE_SHORT_MS },
  invalidate: {
    onCreate: [vehicleKeys.lists()],
    onUpdate: (id) => [vehicleKeys.lists(), vehicleKeys.detail(id)],
    onDelete: [vehicleKeys.lists()],
  },
});

/**
 * Hook to fetch paginated vehicles list
 */
export function useVehicles(
  params: VehiclesQueryParamsInput = {},
  options?: { enabled?: boolean }
) {
  return vehiclesCrud.useList(params, options);
}

/**
 * Hook to fetch fleet summary statistics
 * Optimized for large fleets (10k+ vehicles)
 */
export function useFleetSummary(range?: { from?: string; to?: string; groupId?: string }) {
  return useQuery({
    queryKey: vehicleKeys.summary(range),
    queryFn: () => getFleetSummary(range),
    staleTime: STALE_SHORT_MS, // 30 seconds
    refetchInterval: STALE_MEDIUM_MS, // Auto-refresh every minute
  });
}

/**
 * Hook to fetch single vehicle with details
 */
export function useVehicle(id: string | undefined) {
  return vehiclesCrud.useDetail(id);
}

/**
 * Hook to create a vehicle
 */
export function useCreateVehicle() {
  return vehiclesCrud.useCreate();
}

/**
 * Hook to update a vehicle
 */
export function useUpdateVehicle() {
  return vehiclesCrud.useUpdate();
}

/** The vehicle's track over a window, for the mini-map beside its page. */
export function useVehicleTrack(id: string | undefined, range: { from: string; to: string }) {
  return useQuery({
    queryKey: vehicleKeys.track(id ?? '', range),
    queryFn: () => getVehicleTrack(id as string, range),
    enabled: Boolean(id),
    placeholderData: (previous) => previous,
    staleTime: STALE_SHORT_MS,
  });
}
