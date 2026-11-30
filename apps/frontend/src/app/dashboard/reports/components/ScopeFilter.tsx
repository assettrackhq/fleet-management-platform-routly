import { Car, User, Users } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { MultiSelectCombobox } from '@/components/ui/MultiSelectCombobox';
import { useDrivers, useGroups, useVehicles } from '@/hooks';

interface ScopeFilterProps {
  vehicleIds: string[];
  onVehicleIds: (value: string[]) => void;
  groupIds: string[];
  onGroupIds: (value: string[]) => void;
  driverIds: string[];
  onDriverIds: (value: string[]) => void;
}

const PAGE = 100;

/**
 * Which slice of the fleet a report covers. Empty means everything — the same
 * reading the backend gives an omitted filter, so generate, export and saved
 * runs agree.
 */
export function ScopeFilter({
  vehicleIds,
  onVehicleIds,
  groupIds,
  onGroupIds,
  driverIds,
  onDriverIds,
}: ScopeFilterProps) {
  const { t } = useTranslation();
  const vehicles = useVehicles({ limit: PAGE });
  const groups = useGroups({ limit: PAGE });
  const drivers = useDrivers({ limit: PAGE });

  const vehicleOptions = useMemo(
    () =>
      (vehicles.data?.data ?? []).map((v) => ({
        value: v.id,
        label: v.name,
        description: v.plateNumber ?? undefined,
      })),
    [vehicles.data]
  );
  const groupOptions = useMemo(
    () => (groups.data?.data ?? []).map((g) => ({ value: g.id, label: g.name })),
    [groups.data]
  );
  const driverOptions = useMemo(
    () => (drivers.data?.data ?? []).map((d) => ({ value: d.id, label: d.name })),
    [drivers.data]
  );

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-foreground">{t('reports.scope')}</h3>
      <div className="grid gap-3 ">
        <MultiSelectCombobox
          options={vehicleOptions}
          value={vehicleIds}
          onChange={onVehicleIds}
          isLoading={vehicles.isLoading}
          icon={<Car className="h-4 w-4" />}
          placeholder={t('reports.scopeVehicles')}
          searchPlaceholder={t('common.search')}
          emptyMessage={t('reports.scopeVehiclesEmpty')}
        />
        <MultiSelectCombobox
          options={groupOptions}
          value={groupIds}
          onChange={onGroupIds}
          isLoading={groups.isLoading}
          icon={<Users className="h-4 w-4" />}
          placeholder={t('reports.scopeGroups')}
          searchPlaceholder={t('common.search')}
          emptyMessage={t('reports.scopeGroupsEmpty')}
        />
        <MultiSelectCombobox
          options={driverOptions}
          value={driverIds}
          onChange={onDriverIds}
          isLoading={drivers.isLoading}
          icon={<User className="h-4 w-4" />}
          placeholder={t('reports.scopeDrivers')}
          searchPlaceholder={t('common.search')}
          emptyMessage={t('reports.scopeDriversEmpty')}
        />
      </div>
    </div>
  );
}
