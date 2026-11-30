import { computeVehicleStatus } from '../../../services/vehicleStatus.js';
import type { CurrentDriver } from '../../drivers/currentDrivers.js';
import type { EventAggregate } from '../eventAggregates.js';
import type { LatestPosition } from './types.js';

/**
 * Columns the list can be ordered by. Everything but name is derived outside
 * the vehicle row — from telemetry, from the day's events, or from the
 * assignment intervals — so it cannot be ordered in the page query.
 */
export type VehicleListSort =
  | 'name'
  | 'status'
  | 'lastSeen'
  | 'speed'
  | 'trips'
  | 'distance'
  | 'driver'
  | 'driverSince';
export type SortDir = 'asc' | 'desc';

export interface SortCandidate {
  id: string;
  ident: string | null;
  name: string;
  assetClass: 'POWERED' | 'UNPOWERED';
}

export interface SortMaps {
  positionsByIdent: Map<string, LatestPosition>;
  aggregatesById: Map<string, EventAggregate>;
  /** Only loaded for a driver order; absent everywhere else. */
  currentDriverById?: Map<string, CurrentDriver | null>;
  offlineThresholdMs: number;
}

/** Legend order: moving first, a silent tracker last. */
const STATUS_ORDER = { moving: 0, idle: 1, parked: 2, offline: 3 } as const;

/**
 * Order candidates by a column the vehicle row does not carry. Pure, so the
 * ordering is unit-tested without ClickHouse or Postgres: a missing reading
 * sorts last in both directions, because a tracker that never spoke is not
 * the slowest one, and a vehicle nobody is driving is not the first driver.
 */
export function sortCandidates(
  candidates: SortCandidate[],
  sort: VehicleListSort,
  dir: SortDir,
  maps: SortMaps
): SortCandidate[] {
  const { positionsByIdent, aggregatesById, currentDriverById, offlineThresholdMs } = maps;
  const mult = dir === 'asc' ? 1 : -1;

  const statusOf = (candidate: SortCandidate) => {
    const position = candidate.ident ? (positionsByIdent.get(candidate.ident) ?? null) : null;
    return computeVehicleStatus(position, {
      offlineThresholdMs,
      assetClass: candidate.assetClass,
    });
  };
  const positionOf = (candidate: SortCandidate) =>
    candidate.ident ? (positionsByIdent.get(candidate.ident) ?? null) : null;
  const driverOf = (candidate: SortCandidate) => currentDriverById?.get(candidate.id) ?? null;

  const valueOf = (candidate: SortCandidate): number | null => {
    switch (sort) {
      case 'status':
        return STATUS_ORDER[statusOf(candidate)];
      case 'lastSeen': {
        const timestamp = positionOf(candidate)?.timestamp;
        return timestamp ? new Date(timestamp).getTime() : null;
      }
      case 'speed':
        return positionOf(candidate)?.speed ?? null;
      case 'trips':
        return aggregatesById.get(candidate.id)?.trips ?? 0;
      case 'distance':
        return aggregatesById.get(candidate.id)?.distance ?? 0;
      case 'driverSince': {
        // The static default pairing has no start, so it sorts with the rows
        // nobody is driving: it is a fallback, not a stint that began.
        const since = driverOf(candidate)?.since;
        return since ? new Date(since).getTime() : null;
      }
      case 'driver':
      case 'name':
        return null;
    }
  };

  // Names repeat — the plate is what is unique — so the id has the last
  // word. Without it two vehicles called the same thing are left in whatever
  // order the candidate query happened to return them in, and page 2 is a
  // separate query, free to return the other one: the same vehicle twice,
  // another one missing. The tiebreak reads ascending in both directions,
  // which is all it has to do to be total.
  const byIdentity = (a: SortCandidate, b: SortCandidate) =>
    a.name.localeCompare(b.name) || a.id.localeCompare(b.id);

  return [...candidates].sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name) * mult || a.id.localeCompare(b.id);
    if (sort === 'driver') {
      // The only column ordered by text rather than a number. Same shape as
      // the numeric path below: nobody driving is last in both directions,
      // and the identity tiebreak keeps the order total across pages.
      const [na, nb] = [driverOf(a)?.name ?? null, driverOf(b)?.name ?? null];
      if (na === null && nb === null) return byIdentity(a, b);
      if (na === null) return 1;
      if (nb === null) return -1;
      return na.localeCompare(nb) * mult || byIdentity(a, b);
    }
    const [va, vb] = [valueOf(a), valueOf(b)];
    if (va === null && vb === null) return byIdentity(a, b);
    if (va === null) return 1;
    if (vb === null) return -1;
    if (va !== vb) return (va - vb) * mult;
    return byIdentity(a, b);
  });
}
