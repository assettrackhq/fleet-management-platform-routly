import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ActionSheetOption } from '@/components/ui';
import { withAssignedVehicles } from '@/lib/roster';
import { countByStatus, vehicleStatus } from '@/lib/vehicle';
import type { VehicleStatus } from '@/types';
import { useDebounced } from './useDebounced';
import { useWholeRoster } from './useDrivers';
import { useGroups } from './useGroups';
import { useWholeFleet } from './useVehicles';

/**
 * What the fleet screen is showing, and what it is hiding.
 *
 * Filtering lives here rather than in the screen so the screen is the layout —
 * a map, a floating header and a sheet — and this is the reasoning. The two
 * lists are narrowed by one search box between them, which is why the term is
 * held here and not inside either list.
 *
 * It sits in `src/hooks` rather than beside the screen because expo-router
 * treats every file under `app/` as a route, and a module with no default
 * export is one it warns about on every launch.
 */

/**
 * @param wantsDrivers whether the roster is the visible half of the sheet. The
 *   fleet screen fetched it either way, which is a request and a render for a
 *   list most sessions never open.
 */
export function useFleetFilters(wantsDrivers = true) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<VehicleStatus | undefined>();
  const [groupId, setGroupId] = useState<string>('all');

  const vehiclesQuery = useWholeFleet();
  const driversQuery = useWholeRoster(wantsDrivers);
  const groupsQuery = useGroups();

  const vehicles = useMemo(() => vehiclesQuery.data?.data ?? [], [vehiclesQuery.data]);
  const counts = useMemo(() => countByStatus(vehicles), [vehicles]);
  const needle = useDebounced(search).trim().toLowerCase();

  /**
   * Driver rows carry a vehicle id but no position; this supplies the rest.
   * Built once per fleet update rather than scanned per row — a linear search
   * inside a list's render is a quiet way to make scrolling quadratic.
   */
  const statusByVehicle = useMemo(() => {
    const byId = new Map<string, VehicleStatus>();
    for (const vehicle of vehicles) byId.set(vehicle.id, vehicleStatus(vehicle));
    return byId;
  }, [vehicles]);

  const statusOf = useCallback(
    (vehicleId: string) => statusByVehicle.get(vehicleId),
    [statusByVehicle]
  );

  const groupOptions = useMemo<Array<ActionSheetOption<string>>>(
    () => [
      { value: 'all', label: t('fleet.allGroups') },
      ...(groupsQuery.data?.data ?? []).map((group) => ({
        value: group.id,
        label: group.name,
        description: group.description ?? undefined,
      })),
    ],
    [groupsQuery.data, t]
  );

  const filteredVehicles = useMemo(
    () =>
      vehicles.filter((vehicle) => {
        if (groupId !== 'all' && vehicle.groupId !== groupId) return false;
        if (statusFilter && vehicleStatus(vehicle) !== statusFilter) return false;
        if (!needle) return true;
        return [
          vehicle.name,
          vehicle.plateNumber,
          vehicle.brand,
          vehicle.model,
          vehicle.driver?.name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(needle);
      }),
    [vehicles, needle, statusFilter, groupId]
  );

  const roster = useMemo(
    () => withAssignedVehicles(driversQuery.data?.data ?? [], vehicles),
    [driversQuery.data, vehicles]
  );

  const filteredDrivers = useMemo(() => {
    if (!needle) return roster;
    return roster.filter((driver) =>
      [driver.name, driver.phone, driver.vehicles?.[0]?.name, driver.vehicles?.[0]?.plateNumber]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(needle)
    );
  }, [roster, needle]);

  return {
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    groupId,
    setGroupId,
    groupOptions,
    hasGroups: (groupsQuery.data?.data.length ?? 0) > 1,
    counts,
    vehicles,
    filteredVehicles,
    filteredDrivers,
    statusOf,
    vehiclesQuery,
    driversQuery,
  };
}
