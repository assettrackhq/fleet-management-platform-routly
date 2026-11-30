/**
 * How often each kind of server data is asked for again, on every client.
 *
 * Two clients polling the same endpoints at different rates make capacity
 * impossible to reason about — and the mobile app had drifted to the faster
 * side of every one of them: the fleet list every 30 seconds against the web's
 * 60, notifications every 30 against 60. On a phone that is the side that
 * costs battery and a data plan.
 *
 * The web values live scattered through its hooks (`useAllVehicles` and
 * `useVehicles` at 60s list / 30s detail, `useEvents` at 60s, `useNotifications`
 * at 60s list / 30s unread — see `apps/frontend/src/lib/constants.ts` for the
 * `STALE_*` pair), so they are written down here instead of imported from
 * there: apps never reach into each other. The mobile app reads these
 * directly, and `polling.test.ts` beside it fails if it ever stops.
 *
 * `staleTime` matches the interval wherever the two are the same question:
 * data that will be refetched in a minute is not worth refetching on mount
 * thirty seconds in.
 */

const SECOND = 1000;

export const POLL_INTERVALS = {
  /** Positions on the fleet list and the map. */
  fleet: 60 * SECOND,
  /** One vehicle being watched, which is a closer look than the list. */
  vehicle: 30 * SECOND,
  /** The alert feed. */
  notifications: 60 * SECOND,
  /** The unread badge, which is what tells someone to open the feed. */
  unreadCount: 30 * SECOND,
  /** Events on a vehicle's screen. */
  events: 60 * SECOND,
} as const;

export const STALE_TIMES = {
  fleet: 30 * SECOND,
  vehicle: 30 * SECOND,
  notifications: 30 * SECOND,
  /** A roster changes when someone is hired, not while it is being read. */
  roster: 5 * 60 * SECOND,
  /** Aggregations over a window that has already closed. */
  analytics: 60 * SECOND,
  /** Zones and groups change about as often as the depot does. */
  configuration: 10 * 60 * SECOND,
} as const;
