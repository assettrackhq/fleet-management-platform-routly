import { useMemo } from 'react';
import type { RecordSort } from '@/components/records';
import { useAllVehicles } from '@/hooks/useAllVehicles';
import { useDrivers } from '@/hooks/useDrivers';
import { useFleetLive } from '@/hooks/useFleetLive';
import { statesFor } from '@/lib/liveStates';
import { buildDriverRows } from './rows';
import type { DriverRow } from './types';

/**
 * The drivers list in the order asked for.
 *
 * The whole roster arrives in one request (the endpoint caps at 1000) and the
 * whole fleet through the paged walk the map shares, so the order below runs
 * over the complete list rather than over a page — which is why it may run
 * here. "Since" is not a driver field the roster endpoint could order by: it
 * comes off each unit's `currentDriver`.
 */
export function sortDriverRows(rows: DriverRow[], sort: RecordSort): DriverRow[] {
  const dir = sort.direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (sort.field === 'since') {
      // A start orders by time; a static pairing has none and follows, and
      // not driving at all comes last — in both directions.
      const rank = (row: DriverRow) => (row.since ? 0 : row.vehicleId ? 1 : 2);
      if (rank(a) !== rank(b) || !a.since || !b.since) return rank(a) - rank(b);
      return (new Date(a.since).getTime() - new Date(b.since).getTime()) * dir;
    }
    return a.name.localeCompare(b.name) * dir;
  });
}

export function useDriverRows(sort: RecordSort) {
  const { data: drivers, isLoading, error, refetch } = useDrivers({ limit: 1000, isActive: true });
  const { data: fleet } = useAllVehicles();
  const { data: live } = useFleetLive();

  const rows = useMemo<DriverRow[]>(() => {
    const roster = drivers?.data ?? [];
    const liveById = new Map((live?.vehicles ?? []).map((vehicle) => [vehicle.id, vehicle]));
    // `buildDriverRows` keeps the roster's order one-for-one, so the index
    // pairs each row with the driver it was built from.
    return buildDriverRows(roster, fleet?.data ?? []).map((row, index) => {
      const driver = roster[index];
      const vehicle = row.vehicleId ? liveById.get(row.vehicleId) : undefined;
      return {
        id: row.driverId,
        name: row.driverName,
        phone: driver?.phone ?? undefined,
        email: driver?.email ?? undefined,
        licenseNumber: driver?.licenseNumber ?? undefined,
        licenseExpiry: driver?.licenseExpiry ?? undefined,
        vehicleId: row.vehicleId ?? undefined,
        vehicleName: row.vehicleName ?? undefined,
        state: statesFor(vehicle, 'list')[0],
        status: vehicle ? (vehicle.status === 'parked' ? 'stopped' : vehicle.status) : undefined,
        assetClass: vehicle?.assetClass,
        since: row.since ?? undefined,
        source: row.source ?? undefined,
        place: vehicle?.place?.label,
      };
    });
  }, [drivers, fleet, live]);

  const sorted = useMemo(() => sortDriverRows(rows, sort), [rows, sort]);

  // Either half can be cut short: the roster at the endpoint's thousand, the
  // fleet at the walk's ten pages. Saying so beats a table that looks complete.
  const total = drivers?.pagination?.total ?? rows.length;
  const truncated = total > rows.length || (fleet?.isTruncated ?? false);

  return {
    rows: sorted,
    total,
    truncated,
    isLoading: isLoading && rows.length === 0,
    error: error instanceof Error ? error.message : null,
    refetch,
  };
}
