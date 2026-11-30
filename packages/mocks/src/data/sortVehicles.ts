import type { VehiclePosition } from '@routly/shared';
import { statusOf } from './fleet';

/** Legend order, as the API sorts it: moving first, a silent tracker last. */
const STATUS_ORDER = { moving: 0, idle: 1, parked: 2, offline: 3 } as const;

const KEYS = [
  'name',
  'status',
  'lastSeen',
  'speed',
  'trips',
  'distance',
  'driver',
  'driverSince',
] as const;
export type VehicleSort = (typeof KEYS)[number];

interface Sortable {
  name: string;
  lastPosition?: VehiclePosition | null;
  todayStats?: { trips?: number; distance?: number } | null;
  /** Who is driving now; the static default pairing carries no `since`. */
  currentDriver?: { name: string; since: string | null } | null;
}

/**
 * The list order `/v1/vehicles` answers, repeated on the fixtures.
 *
 * The real route moved ordering to the server, so the table stopped sorting
 * its own page — and the demo, which answers from here, stopped sorting at
 * all: every header click wrote a new `?sort=` and brought the same rows
 * back. Same rules as `apps/backend/src/routes/vehicles/listFetch.ts`: a
 * missing reading sorts last in both directions, because a tracker that never
 * spoke is not the slowest one, and ties break by name so paging is stable.
 */
export function sortVehicles<T extends Sortable>(
  rows: T[],
  sort: string | null,
  dir: string | null
): T[] {
  const key = (KEYS as readonly string[]).includes(sort ?? '') ? (sort as VehicleSort) : 'name';
  const mult = dir === 'desc' ? -1 : 1;

  const valueOf = (row: T): number | null => {
    switch (key) {
      case 'status': {
        const status = statusOf(row.lastPosition);
        return STATUS_ORDER[status === 'stopped' ? 'parked' : status];
      }
      case 'lastSeen': {
        const timestamp = row.lastPosition?.timestamp;
        return timestamp ? new Date(timestamp).getTime() : null;
      }
      case 'speed':
        return row.lastPosition?.speed ?? null;
      case 'trips':
        return row.todayStats?.trips ?? 0;
      case 'distance':
        return row.todayStats?.distance ?? 0;
      case 'driverSince': {
        // The static default pairing has no start, so it sorts with the rows
        // nobody is driving: it is a fallback, not a stint that began.
        const since = row.currentDriver?.since;
        return since ? new Date(since).getTime() : null;
      }
      case 'driver':
      case 'name':
        return null;
    }
  };

  return [...rows].sort((a, b) => {
    if (key === 'name') return a.name.localeCompare(b.name) * mult;
    if (key === 'driver') {
      const [na, nb] = [a.currentDriver?.name ?? null, b.currentDriver?.name ?? null];
      if (na === null && nb === null) return a.name.localeCompare(b.name);
      if (na === null) return 1;
      if (nb === null) return -1;
      return na.localeCompare(nb) * mult || a.name.localeCompare(b.name);
    }
    const [va, vb] = [valueOf(a), valueOf(b)];
    if (va === null && vb === null) return a.name.localeCompare(b.name);
    if (va === null) return 1;
    if (vb === null) return -1;
    if (va !== vb) return (va - vb) * mult;
    return a.name.localeCompare(b.name);
  });
}
