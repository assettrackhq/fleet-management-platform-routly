import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { TripDetectionForm } from '@/components/trip-detection/TripDetectionForm';
import type { TripSensorOptions } from '@/components/trip-detection/TripSensorSelects';
import { useRole, useUnitSensors } from '@/hooks';
import { SectionShell } from '../../PropertySection';
import type { UnitRecord } from '../../types';

/** Sensor types a trip setting can read as a switch. */
const IGNITION_TYPES = new Set(['ignition', 'digital_input']);
const PRIVATE_TYPES = new Set(['private_use', 'digital_input']);

/**
 * Trip detection for one unit (#115): its own layer over the fleet's and its
 * group's values, with where each comes from. The sensors offered are the
 * unit's own list, or the shared mapping it still reads (#110) — both by the
 * name ingest reads them with, which survives the unit getting its own list.
 */
export function TripsSection({ vehicle }: { vehicle: UnitRecord }) {
  const { t } = useTranslation();
  const { isAdmin } = useRole();
  const { data: sensors } = useUnitSensors(vehicle.id);
  const unpowered = vehicle.assetClass === 'UNPOWERED';

  const options = useMemo<TripSensorOptions>(() => {
    const list = sensors?.data ?? [];
    return {
      ignition: list.filter((s) => IGNITION_TYPES.has(s.type)).map((s) => s.name),
      privateUse: list.filter((s) => PRIVATE_TYPES.has(s.type)).map((s) => s.name),
    };
  }, [sensors]);

  return (
    <SectionShell id="trips" title={t('unitProps.sections.trips')}>
      <TripDetectionForm
        target={{ scope: 'VEHICLE', vehicleId: vehicle.id }}
        canEdit={isAdmin}
        unpowered={unpowered}
        sensors={options}
      />
    </SectionShell>
  );
}
