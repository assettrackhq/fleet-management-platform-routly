import { isFuelTankSensor } from '@routly/shared';
import { useMemo } from 'react';
import { useProfileLayer } from '@/components/profile-inheritance/useProfileLayer';
import { useUnitSensors } from '@/hooks';
import type { FuelProfile, ProfileTarget } from '@/lib/api';

/**
 * One unit's fuel module: its own layer over what it inherits — the fleet's
 * values, and its group's where the group changes them (#196) — and the
 * sensors it may sum as its tanks.
 */
export function useUnitFuelModule(vehicleId: string) {
  const target = useMemo<ProfileTarget>(() => ({ scope: 'VEHICLE', vehicleId }), [vehicleId]);
  const layer = useProfileLayer<FuelProfile>('fuel', target);
  const sensors = useUnitSensors(vehicleId);

  // The unit's own list, or the shared mapping's (#196): a mapping sensor's
  // id is `mapping:<name>`, which ingest still finds by name once the unit
  // gets its own list.
  const levelSensors = useMemo(
    () =>
      (sensors.data?.data ?? [])
        .filter((s) => isFuelTankSensor(s))
        .map((s) => ({ id: s.id, name: s.name })),
    [sensors.data]
  );

  return {
    target,
    layer: { ...layer, isLoading: layer.isLoading || sensors.isLoading },
    levelSensors,
  };
}
