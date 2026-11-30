import type { FleetRow, SortField } from '../components';
import { rowSpeed } from '../components/fleet-table';

/** Blanks sort last in both directions; a missing reading is not a low one. */
function compareNullable(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

/**
 * The full-screen map's order, following the table's. The table itself is
 * ordered by the server; the map draws from the unpaged snapshot, which has
 * no server order to follow, so it repeats the rule locally.
 */
export function compareVehicles(a: FleetRow, b: FleetRow, field: SortField): number {
  switch (field) {
    case 'name':
      return a.name.localeCompare(b.name);
    case 'driver':
    case 'driverSince':
      // The driver lives on the row set rather than on the row, so only the
      // server knows the order. It arrives ordered (blanks last in both
      // directions); ties here keep that order, since the sort is stable.
      return 0;
    case 'status':
      return a.status.localeCompare(b.status);
    case 'lastSeen': {
      const at = (row: FleetRow) => {
        const value = row.live?.lastSeen ?? row.lastSeen;
        return value ? new Date(value).getTime() : null;
      };
      return compareNullable(at(a), at(b));
    }
    case 'trips':
      return (a.trips ?? 0) - (b.trips ?? 0);
    case 'distance':
      return (a.distance ?? 0) - (b.distance ?? 0);
    case 'speed':
      // The same accessor the column renders, so the order matches the figures.
      return compareNullable(rowSpeed(a), rowSpeed(b));
    default:
      return 0;
  }
}
