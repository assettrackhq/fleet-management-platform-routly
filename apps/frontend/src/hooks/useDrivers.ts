import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  assignDriverToVehicle,
  createDriver,
  type DriverAssignmentsQuery,
  type DriversQueryParams,
  deleteDriver,
  getDriver,
  getDriverAssignments,
  getDrivers,
  overrideTripDriver,
  unassignDriverFromVehicle,
  updateDriver,
} from '@/lib/api';
import { STALE_SHORT_MS } from '@/lib/constants';
import { driverAssignmentKeys } from '@/lib/queryKeys';
import { createCrudHooks } from './createCrudHooks';
import { makeCrudKeys } from './queryKeys';
import { tripKeys } from './useTrips';
import { vehicleKeys } from './useVehicles';

// Query keys factory
const driverKeys = makeCrudKeys<DriversQueryParams>('drivers');

const driversCrud = createCrudHooks({
  keys: driverKeys,
  listFn: getDrivers,
  detailFn: getDriver,
  createFn: createDriver,
  updateFn: updateDriver,
  deleteFn: deleteDriver,
  listOptions: { staleTime: 60 * 1000 },
  detailOptions: { staleTime: 30 * 1000 },
  invalidate: {
    onCreate: [driverKeys.lists()],
    onUpdate: (id) => [driverKeys.lists(), driverKeys.detail(id)],
    onDelete: [driverKeys.lists()],
  },
});

/**
 * Hook to fetch paginated drivers list
 */
export function useDrivers(params: DriversQueryParams = {}, options?: { enabled?: boolean }) {
  return driversCrud.useList(params, options);
}

/**
 * Hook to fetch single driver with vehicles
 */
export function useDriver(id: string | undefined) {
  return driversCrud.useDetail(id);
}

/**
 * Hook to fetch assignment intervals, newest first
 */
export function useDriverAssignments(
  params: DriverAssignmentsQuery,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: driverAssignmentKeys.list(params),
    queryFn: () => getDriverAssignments(params),
    staleTime: STALE_SHORT_MS,
    enabled: options?.enabled ?? true,
  });
}

/**
 * Hook to create a driver
 */
export function useCreateDriver() {
  return driversCrud.useCreate();
}

/**
 * Hook to update a driver
 */
export function useUpdateDriver() {
  return driversCrud.useUpdate();
}

/**
 * Hook to delete a driver
 */
export function useDeleteDriver() {
  return driversCrud.useDelete();
}

/**
 * Hook to assign driver to vehicle
 */
export function useAssignDriverToVehicle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ vehicleId, driverId }: { vehicleId: string; driverId: string }) =>
      assignDriverToVehicle(vehicleId, driverId),
    onSuccess: (_, { vehicleId }) => {
      queryClient.invalidateQueries({ queryKey: vehicleKeys.lists() });
      queryClient.invalidateQueries({ queryKey: vehicleKeys.detail(vehicleId) });
      queryClient.invalidateQueries({ queryKey: driverKeys.lists() });
      queryClient.invalidateQueries({ queryKey: driverAssignmentKeys.all });
    },
  });
}

/**
 * Hook to unassign driver from vehicle
 */
export function useUnassignDriverFromVehicle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vehicleId: string) => unassignDriverFromVehicle(vehicleId),
    onSuccess: (_, vehicleId) => {
      queryClient.invalidateQueries({ queryKey: vehicleKeys.lists() });
      queryClient.invalidateQueries({ queryKey: vehicleKeys.detail(vehicleId) });
      queryClient.invalidateQueries({ queryKey: driverKeys.lists() });
      queryClient.invalidateQueries({ queryKey: driverAssignmentKeys.all });
    },
  });
}

/**
 * Hook to override trip driver
 */
export function useOverrideTripDriver() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tripId, driverId }: { tripId: string; driverId: string | null }) =>
      overrideTripDriver(tripId, driverId),
    onSuccess: (_, { tripId }) => {
      queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) });
      queryClient.invalidateQueries({ queryKey: tripKeys.lists() });
    },
  });
}
