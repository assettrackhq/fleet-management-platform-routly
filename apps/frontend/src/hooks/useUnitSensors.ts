import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  applySensorTemplate,
  createUnitSensor,
  deleteUnitSensor,
  getUnitSensors,
  resetUnitSensors,
  type UnitSensorInput,
  type UnitSensorPatch,
  updateUnitSensor,
} from '@/lib/api';
import { vehicleKeys } from './useVehicles';

const sensorKeys = {
  forVehicle: (vehicleId: string) => ['unitSensors', vehicleId] as const,
};

/** A unit's sensor list (#110). The first read turns its old mapping into the list. */
export function useUnitSensors(vehicleId: string) {
  return useQuery({
    queryKey: sensorKeys.forVehicle(vehicleId),
    queryFn: () => getUnitSensors(vehicleId),
  });
}

/**
 * Add, change and remove a unit's sensors. The vehicle mirrors the list into
 * its old mapping, which the vehicles table still reads, so vehicles are read
 * again too.
 */
export function useUnitSensorMutations(vehicleId: string) {
  const queryClient = useQueryClient();
  const onSuccess = () => {
    void queryClient.invalidateQueries({ queryKey: sensorKeys.forVehicle(vehicleId) });
    void queryClient.invalidateQueries({ queryKey: vehicleKeys.all });
  };
  return {
    create: useMutation({
      mutationFn: (body: UnitSensorInput) => createUnitSensor(vehicleId, body),
      onSuccess,
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: string; body: UnitSensorPatch }) =>
        updateUnitSensor(vehicleId, id, body),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: (id: string) => deleteUnitSensor(vehicleId, id),
      onSuccess,
    }),
    applyTemplate: useMutation({
      mutationFn: (deviceTypeId: string) => applySensorTemplate(vehicleId, deviceTypeId),
      onSuccess,
    }),
    reset: useMutation({ mutationFn: () => resetUnitSensors(vehicleId), onSuccess }),
  };
}
