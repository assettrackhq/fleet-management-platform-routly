import i18n from '@/i18n';
import type { RuFormat } from '@/i18n/locales/ru/format';
import { formatDateTime, formatNumber } from './locale';

export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return i18n.t('format.duration.hoursMinutes', { hours, minutes });
  }
  return i18n.t('format.duration.minutes', { minutes });
}

export function formatDistance(km: number, options?: { compact?: boolean }): string {
  const unit = i18n.t('format.units.km');
  if (options?.compact) {
    // "12.3K km" in English, "12,3 тыс. км" in Russian.
    return `${formatNumber(km, { notation: 'compact', maximumFractionDigits: 1 })} ${unit}`;
  }
  return `${formatNumber(km, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${unit}`;
}

/** A speed in whole km/h, the precision every speed in the interface uses. */
export function formatSpeed(kmh: number): string {
  return `${formatNumber(Math.round(kmh))} ${i18n.t('format.units.kmh')}`;
}

/**
 * A unit symbol that arrived as data — a KPI definition, a report column, a
 * fleet-table column from the API — in the interface's language. Anything not
 * listed is shown as it came.
 */
const UNIT_KEYS: Record<string, keyof RuFormat['format']['units']> = {
  'km/h': 'kmh',
  km: 'km',
  'km²': 'km2',
  m: 'm',
  'm²': 'm2',
  L: 'l',
  l: 'l',
  'L/100km': 'lPer100km',
  'L/100 km': 'lPer100km',
  h: 'h',
  min: 'min',
  s: 's',
  ms: 'ms',
};

export function localizeUnit(unit: string): string {
  const key = UNIT_KEYS[unit];
  return key ? i18n.t(`format.units.${key}`) : unit;
}

/**
 * How long ago something was, in words.
 *
 * The fleet map can show a position from months back — a tracker whose raw
 * telemetry has aged out still has a last known place, and hiding it would
 * leave the vehicle nowhere at all. Drawn without its age, that dot is
 * indistinguishable from one reported a minute ago.
 */
export function formatTimeAgo(timestamp: string | Date, now: Date = new Date()): string | null {
  const then = timestamp instanceof Date ? timestamp : new Date(timestamp);
  if (Number.isNaN(then.getTime())) return null;

  const seconds = Math.round((now.getTime() - then.getTime()) / 1000);
  // A clock skew into the future reads as now, not as a negative age.
  if (seconds < 60) return i18n.t('format.timeAgo.justNow');

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return i18n.t('format.timeAgo.minutes', { count: minutes });

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return i18n.t('format.timeAgo.hours', { count: hours });

  const days = Math.floor(hours / 24);
  if (days < 30) return i18n.t('format.timeAgo.days', { count: days });

  // Past a month, a date is more use than a count of days.
  return formatDateTime(then, { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Parse a timestamp, or get null.
 *
 * `date-fns` 4 throws `RangeError: Invalid time value` rather than returning
 * something harmless, so `formatDistanceToNow(new Date(apiValue))` takes the
 * whole page down when the API sends a malformed date. Three components did
 * exactly that. Guard the parse once and the callers can branch on null.
 */
export function parseDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
