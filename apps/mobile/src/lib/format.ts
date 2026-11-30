import i18n from '@/i18n';

/**
 * Formatting, with nothing native in it.
 *
 * These lived in `utils.ts` alongside `Linking` and `Platform`, which meant
 * importing a date formatter dragged in React Native — and made the logic
 * untestable outside a device. The same file also carried a debounce, a clamp,
 * an id generator and an initials helper that nothing in the app called.
 *
 * Dates and durations are read, not just displayed, so the words in them are
 * translated and the numbers follow the chosen language rather than the
 * device's — someone reading the app in Spanish wants `hace 5 min` and
 * `5 sept`, whatever their phone is set to.
 */

/** `45m`, `2h 15m`, `30s`. */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return i18n.t('common.notAvailable');
  if (seconds < 60) return i18n.t('time.seconds', { value: Math.round(seconds) });

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours > 0
    ? i18n.t('time.hoursMinutes', { hours, minutes })
    : i18n.t('time.minutes', { value: minutes });
}

const toDate = (value: string | Date): Date =>
  typeof value === 'string' ? new Date(value) : value;

/** `just now`, `12m ago`, `3h ago`, then a date. */
export function formatRelativeTime(timestamp: string | Date, now: Date = new Date()): string {
  const date = toDate(timestamp);
  if (Number.isNaN(date.getTime())) return i18n.t('common.notAvailable');

  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (seconds < 60) return i18n.t('time.justNow');

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return i18n.t('time.minutesAgo', { value: minutes });

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return i18n.t('time.hoursAgo', { value: hours });

  const days = Math.floor(hours / 24);
  if (days < 7) return i18n.t('time.daysAgo', { value: days });

  return date.toLocaleDateString(i18n.language);
}

export function formatTime(timestamp?: string | Date | null): string {
  if (!timestamp) return i18n.t('common.notAvailable');
  const date = toDate(timestamp);
  if (Number.isNaN(date.getTime())) return i18n.t('common.notAvailable');
  return date.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' });
}

export function formatDate(timestamp?: string | Date | null): string {
  if (!timestamp) return i18n.t('common.notAvailable');
  const date = toDate(timestamp);
  if (Number.isNaN(date.getTime())) return i18n.t('common.notAvailable');
  return date.toLocaleDateString(i18n.language, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * A quantity, at whatever size it turns out to be.
 *
 * A fleet's weekly fuel is five figures and its per-trip fuel is two, and one
 * fixed number of decimals cannot serve both: `19457.2 L` reads as noise and
 * `2 L` throws away the only digit that mattered. Above a thousand the
 * fractional part is below the measurement's own error anyway, so it goes, and
 * the thousands are grouped because a five-digit run is not something anyone
 * parses at a glance.
 *
 * Grouping follows the chosen language, so a Spanish reader gets full stops
 * and an English one commas without either being asked.
 */
export function formatQuantity(value: number): string {
  if (!Number.isFinite(value)) return i18n.t('common.notAvailable');
  const magnitude = Math.abs(value);
  // Zero is exact; "0.00 km" claims a precision that a nothing does not have.
  const decimals = magnitude === 0 || magnitude >= 1000 ? 0 : magnitude >= 10 ? 1 : 2;
  return value.toLocaleString(i18n.language, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** A whole count, grouped. Never a decimal — there is no half an event. */
export function formatCount(value: number): string {
  if (!Number.isFinite(value)) return i18n.t('common.notAvailable');
  return Math.round(value).toLocaleString(i18n.language);
}

/**
 * A position, for a row that has one and no address for it.
 *
 * Events carry coordinates and nothing else — geocoding happens for trips and
 * not for the other nineteen event types — so a timeline row showing where
 * something happened has these or has nothing. Four decimals is about eleven
 * metres, which is the width of the road; a fifth would be claiming the lane.
 *
 * Not localised on purpose. A coordinate pair is read by people who are about
 * to paste it into a map, and `52,2297` with a decimal comma is not a number
 * any of them accept.
 */
export function formatCoords(lat: number, lon: number): string {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return i18n.t('common.notAvailable');
  return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
}
