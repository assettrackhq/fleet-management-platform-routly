import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createDevice,
  type DeviceInput,
  getDeviceTypes,
  getVehicleDevice,
  updateDevice,
} from '@/lib/api';
import { vehicleKeys } from './useVehicles';

const deviceKeys = {
  all: ['devices'] as const,
  types: () => [...deviceKeys.all, 'types'] as const,
  forVehicle: (vehicleId: string) => [...deviceKeys.all, 'vehicle', vehicleId] as const,
};

/** The device type catalogue. Changed only from the admin console, so cached long. */
export function useDeviceTypes() {
  return useQuery({
    queryKey: deviceKeys.types(),
    queryFn: async () => (await getDeviceTypes()).data,
    staleTime: 5 * 60 * 1000,
  });
}

export function useVehicleDevice(vehicleId: string) {
  return useQuery({
    queryKey: deviceKeys.forVehicle(vehicleId),
    queryFn: () => getVehicleDevice(vehicleId),
  });
}

/**
 * Saves a device, or registers one for the vehicle when `id` is absent. The
 * vehicle mirrors the device's ident, SIM and provider id, so the vehicles
 * are read again too.
 */
export function useSaveDevice(vehicleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: DeviceInput }) =>
      id ? updateDevice(id, body) : createDevice({ ...body, vehicleId }),
    onSuccess: (device) => {
      queryClient.setQueryData(deviceKeys.forVehicle(vehicleId), device);
      void queryClient.invalidateQueries({ queryKey: vehicleKeys.all });
    },
  });
}
