const PATHS = {
  vehicle: '/dashboard/vehicles',
  trip: '/dashboard/trips',
  driver: '/dashboard/drivers',
  activity: '/dashboard/activities',
  // Fuel fills and drains are events too, and open on the same page.
  event: '/dashboard/events',
  maintenance: '/dashboard/maintenance/records',
  'report-template': '/dashboard/reports/templates',
  'event-type': '/dashboard/admin/events/types',
} as const;

export type RecordType = keyof typeof PATHS;

/** Which record a descriptor draws, and the list it was opened from. */
export interface RecordRef {
  type: RecordType;
  id: string;
  /** The `?list=` the full page walks with previous/next. */
  list?: string;
}

interface RecordHrefOptions {
  /** The tab to open on. `home` is the panel's own and maps to the page default. */
  tab?: string;
  list?: string;
}

/**
 * The full-page link for one record. Expand, new window, the row's own link
 * and previous/next all go through here, so the tab the reader was on and the
 * list they came from travel together instead of each caller dropping one.
 */
export function recordHref(
  type: RecordType,
  id: string,
  { tab, list }: RecordHrefOptions = {}
): string {
  const query: string[] = [];
  if (tab && tab !== 'home') query.push(`tab=${encodeURIComponent(tab)}`);
  if (list) query.push(`list=${encodeURIComponent(list)}`);
  const path = `${PATHS[type]}/${encodeURIComponent(id)}`;
  return query.length > 0 ? `${path}?${query.join('&')}` : path;
}
