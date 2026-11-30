/**
 * The live board's states, as `routes/fleet/activeStates` answers them.
 *
 * The five system states with the display settings the migration seeds, plus
 * two configured types — a door on a digital input, which stays open as an
 * interval, and a panic button, a POINT event held for fifteen minutes — so
 * the demo shows what a configured state does to a marker and a list row: it
 * outranks the motion state, it chips beside it, and the legend and the
 * filter name it.
 */

type LiveStatus = 'moving' | 'parked' | 'idle' | 'offline';

const entry = (slug: string, name: string, color: string, icon: string, priority: number) => ({
  slug,
  name,
  color,
  icon,
  priority,
  showOnMap: true,
  showInUnitList: true,
});

/** Highest priority first, as the API orders the catalog. */
export const STATE_CATALOG = [
  entry('offline', 'Offline', 'event-red', 'wifi-off', 100),
  entry('panic-button', 'Panic button', 'event-purple', 'alert', 60),
  entry('door-open', 'Door open', 'event-orange', 'door-open', 40),
  entry('in-geofence', 'In geofence', 'event-indigo', 'map-pin', 30),
  entry('idling', 'Idling', 'event-yellow', 'pause', 20),
  entry('moving', 'Moving', 'event-green', 'navigation', 10),
  entry('parked', 'Parked', 'muted', 'square-parking', 5),
];

const bySlug = new Map(STATE_CATALOG.map((state) => [state.slug, state]));

interface StateFacts {
  status: LiveStatus;
  /** Standing in a geofence, and since when. */
  geofenceSince: string | null;
  /** A door opened on a digital input, and since when. */
  doorSince: string | null;
  /** A panic button pressed inside its hold window, and when. */
  panicAt?: string | null;
}

/**
 * One vehicle's active states, highest priority first.
 *
 * The derived system state always; in-geofence and the door when the facts
 * say so. Derived states know the vehicle is moving, not since when.
 */
export function activeStatesOf({ status, geofenceSince, doorSince, panicAt }: StateFacts) {
  const active: Array<{ slug: string; since: string | null }> = [
    { slug: status === 'idle' ? 'idling' : status, since: null },
  ];
  if (geofenceSince) active.push({ slug: 'in-geofence', since: geofenceSince });
  if (doorSince) active.push({ slug: 'door-open', since: doorSince });
  if (panicAt) active.push({ slug: 'panic-button', since: panicAt });
  return active
    .flatMap(({ slug, since }) => {
      const known = bySlug.get(slug);
      return known ? [{ ...known, since }] : [];
    })
    .sort((a, b) => b.priority - a.priority);
}
