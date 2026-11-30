import type { DisplayConfig, StateMode } from '@routly/shared';

/** One state a vehicle is in right now, as the map and the list read it. */
export interface ActiveState {
  slug: string;
  name: string;
  /** When the state began. Null when nothing recorded it: a system state
    before the calculators opened an interval for it. */
  since: string | null;
  /** Semantic token name, never a hex; the reader resolves it per theme. */
  color: string | null;
  icon: string | null;
  /** Larger wins the marker when several states are active. */
  priority: number;
  /** Where the state draws: a state off the map still chips in the unit list,
    and the other way round. Both off and it is not active here at all. */
  showOnMap: boolean;
  showInUnitList: boolean;
}

/** A state the organization can see, active or not: the legend and the filter. */
export type StateCatalogEntry = Omit<ActiveState, 'since'>;

/** An event type's state settings, as `loadStateDisplays` keys them by slug. */
export interface StateDisplay {
  slug: string;
  name: string;
  stateMode: StateMode;
  display: DisplayConfig;
}

export type LiveStatus = 'moving' | 'parked' | 'idle' | 'offline';

export interface AssembleInput {
  status: LiveStatus;
  /** When `status` began, as `resolveStatusSince` answers it. */
  statusSince?: string | null;
  /** Open intervals of this vehicle: configured states plus calculator visits. */
  openStates: Array<{ type: string; begin: Date }>;
  lastEvent?: { type: string; timestamp: string } | null;
  displays: Map<string, StateDisplay>;
  now?: number;
}

/**
 * What the derived-status pass keeps, once `state=` has been resolved: a
 * vehicle in one of `statuses`, or one of `orIds` — the vehicles holding an
 * open interval of a configured state the same request asked for. Status is
 * derived after positions load, so the union of the two cannot be one
 * database `where`.
 */
export interface StatusMatch {
  statuses: ReadonlySet<LiveStatus>;
  orIds?: ReadonlySet<string>;
}
