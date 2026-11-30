import type { FleetLiveResponse, LiveVehicle } from '@/lib/api';
import { parseList } from '@/lib/urlState';

/** One state a unit is in right now, as the live snapshot sends it. */
export type LiveState = LiveVehicle['activeStates'][number];
/** A state the organization shows, active or not: the legend and the filter. */
export type StateCatalogEntry = FleetLiveResponse['states'][number];

/**
 * States that need an engine running. A towed asset has none, so whatever a
 * spliced-in ignition line says, it never wears one.
 */
const ENGINE_STATES = new Set(['idling']);

/**
 * A unit's active states for one surface, highest priority first.
 *
 * The map draws the ones flagged `showOnMap`, the list chips the ones flagged
 * `showInUnitList`; the order is the server's, so the first is the primary.
 * A flag the server did not send counts as on, as the display defaults are.
 */
export function statesFor(live: LiveVehicle | undefined, surface: 'map' | 'list'): LiveState[] {
  if (!live) return [];
  const isTowed = live.assetClass === 'UNPOWERED';
  return (live.activeStates ?? []).filter((state) => {
    if (isTowed && ENGINE_STATES.has(state.slug)) return false;
    return surface === 'map' ? state.showOnMap !== false : state.showInUnitList !== false;
  });
}

/**
 * The state an old `?status=` link meant. The table said "stopped" and
 * "idle" where the states say "parked" and "idling".
 */
export function stateForLegacyStatus(status: string): string | undefined {
  switch (status) {
    case 'moving':
    case 'offline':
      return status;
    case 'idle':
      return 'idling';
    case 'stopped':
    case 'parked':
      return 'parked';
    default:
      return undefined;
  }
}

/**
 * The slugs a link's `?state=` carries: `a,b` as the filter writes it, or a
 * repeated `state=a&state=b`, which the router reads as an array. `all` is
 * the old way of saying none.
 */
export function stateSlugs(raw: unknown): string[] {
  const parts = Array.isArray(raw) ? raw : [raw];
  const slugs = parts.flatMap((part) => (typeof part === 'string' ? parseList(part) : []));
  return [...new Set(slugs)].filter((slug) => slug !== 'all');
}

/** The states a fleet link filters by: its `?state=`, or the one an old `?status=` meant. */
export function stateFilterOf(state: unknown, status: string): string[] {
  const slugs = stateSlugs(state);
  const legacy = stateForLegacyStatus(status);
  return slugs.length > 0 || !legacy ? slugs : [legacy];
}
