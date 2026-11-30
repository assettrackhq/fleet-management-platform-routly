import { useId, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useDrivers, useGroups, useVehicles } from '@/hooks';
import { EntityFilterSelect } from './EntityFilterSelect';

interface FleetScope {
  vehicleId?: string;
  groupId?: string;
  driverId?: string;
}

interface FleetScopeSelectsProps {
  value: FleetScope;
  onChange: (patch: FleetScope) => void;
  /** Classes for the box around each label and control. */
  className?: string;
  labelClassName?: string;
  triggerClassName?: string;
}

/** The vehicle, group and driver pickers, each ending in an "all" option. */
export function FleetScopeSelects({
  value,
  onChange,
  className,
  labelClassName,
  triggerClassName,
}: FleetScopeSelectsProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  const { data: vehiclesData } = useVehicles({ limit: 100 });
  const { data: groupsData } = useGroups({ limit: 100 });
  const { data: driversData } = useDrivers({ limit: 100 });

  const vehicles = useMemo(() => vehiclesData?.data ?? [], [vehiclesData?.data]);
  const groups = useMemo(() => groupsData?.data ?? [], [groupsData?.data]);
  const drivers = useMemo(() => driversData?.data ?? [], [driversData?.data]);

  const shared = { className, labelClassName, triggerClassName };
  return (
    <>
      <EntityFilterSelect
        {...shared}
        id={`${fieldId}-vehicle`}
        label={t('common.vehicle')}
        allLabel={t('common.allVehicles')}
        value={value.vehicleId}
        onChange={(vehicleId) => onChange({ vehicleId })}
        options={vehicles}
      />
      <EntityFilterSelect
        {...shared}
        id={`${fieldId}-group`}
        label={t('common.group')}
        allLabel={t('common.allGroups')}
        value={value.groupId}
        onChange={(groupId) => onChange({ groupId })}
        options={groups}
      />
      <EntityFilterSelect
        {...shared}
        id={`${fieldId}-driver`}
        label={t('common.driver')}
        allLabel={t('common.allDrivers')}
        value={value.driverId}
        onChange={(driverId) => onChange({ driverId })}
        options={drivers}
      />
    </>
  );
}
