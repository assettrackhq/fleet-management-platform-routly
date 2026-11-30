import { Car, Users } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { type NavNode, visibleNav } from '@/components/layout/navItems';
import { useDrivers, useModules, useVehicles } from '@/hooks';
import { useRole } from '@/hooks/useRole';
import type { CommandResult } from './types';

/**
 * What the palette offers for a given query.
 *
 * Three sources, and the order is the order of the answer to "what does an
 * operator mean when they type": a plate or a vehicle name first, because that
 * is the overwhelming case and the thing that had no route to it at all; then
 * a driver; then the screens.
 *
 * Vehicles and drivers are asked of the server rather than filtered in the
 * browser. The fleet list is paginated at 25 and the palette has to find the
 * truck on page seven — filtering whatever happened to be on screen would make
 * it a worse version of the search box it sits above.
 *
 * The screens are filtered by `visibleNav`, so the palette cannot offer a
 * manager a page the rail has already hidden from them, and cannot offer
 * anybody a module their fleet has switched off.
 */
export function useCommandResults(query: string) {
  const { t } = useTranslation();
  const { role } = useRole();
  const { modules } = useModules();

  // A bare palette shows the screens alone rather than asking the server for
  // the first 8 of everything. The palette is unmounted when closed, so there
  // is nothing else to gate on.
  const enabled = query.trim().length > 0;

  const { data: vehiclesData, isFetching: isFetchingVehicles } = useVehicles(
    { search: query, limit: 8 },
    { enabled }
  );
  const { data: driversData } = useDrivers(
    { search: query, limit: 5, isActive: true },
    { enabled }
  );

  const pages = useMemo<CommandResult[]>(() => {
    // Annotated, because the two arms hand back different types — a group's
    // `NavEntry[]` and a bare `[node]` — and inference picks the first one it
    // sees rather than the union. It compiled here and failed on CI, which is
    // the same TypeScript being asked the question in a different order.
    const flat = visibleNav(role, modules).flatMap<NavNode>((node) =>
      node.items ? node.items : node.to ? [node] : []
    );
    return flat.map((entry) => ({
      id: `page:${entry.to}`,
      label: t(`nav.${entry.labelKey}` as never),
      detail: entry.hintKey ? t(`navHints.${entry.hintKey}` as never) : undefined,
      icon: entry.icon,
      to: entry.to as string,
      group: 'pages' as const,
    }));
  }, [role, modules, t]);

  return useMemo(() => {
    const needle = query.trim().toLowerCase();

    const vehicles: CommandResult[] = (vehiclesData?.data ?? []).map((vehicle) => ({
      id: `vehicle:${vehicle.id}`,
      label: vehicle.name,
      detail: vehicle.plateNumber ?? undefined,
      icon: Car,
      to: '/dashboard/vehicles/$id',
      params: { id: vehicle.id },
      group: 'vehicles' as const,
    }));

    const drivers: CommandResult[] = (driversData?.data ?? []).map((driver) => ({
      id: `driver:${driver.id}`,
      label: driver.name,
      detail: driver.licenseNumber ?? undefined,
      icon: Users,
      to: '/dashboard/drivers',
      group: 'drivers' as const,
    }));

    // The screens are matched here rather than by the server, because there are
    // a dozen of them and they are already in memory. Label and hint both, so
    // "who is driving" finds Drivers.
    const matchedPages = needle
      ? pages.filter(
          (page) =>
            page.label.toLowerCase().includes(needle) || page.detail?.toLowerCase().includes(needle)
        )
      : pages;

    return {
      results: [...vehicles, ...drivers, ...matchedPages],
      isFetching: enabled && isFetchingVehicles,
    };
  }, [query, vehiclesData, driversData, pages, enabled, isFetchingVehicles]);
}
