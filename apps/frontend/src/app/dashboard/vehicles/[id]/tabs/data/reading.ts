import type { TFunction } from 'i18next';
import { formatNumber } from '@/lib/locale';

/**
 * A reading older than the vehicle's last message by more than this was not
 * in the last few messages: the tracker is talking, this sensor is not.
 */
const STALE_AFTER_MS = 15 * 60 * 1000;

/** Whether a sensor's value lags the tracker's last word by more than `STALE_AFTER_MS`. */
export function isStale(updatedAt: string | null, lastSeen: string | null): boolean {
  if (!updatedAt) return true;
  if (!lastSeen) return false;
  return Date.parse(lastSeen) - Date.parse(updatedAt) > STALE_AFTER_MS;
}

/** A value as a person reads it: numbers localised, booleans as words, nothing as a dash. */
export function formatReading(t: TFunction, value: number | boolean | string | null): string {
  if (value === null) return '—';
  if (typeof value === 'boolean') return value ? t('common.on') : t('common.off');
  if (typeof value === 'number') return formatNumber(value, { maximumFractionDigits: 2 });
  return value;
}

/** Case-insensitive match of `needle` against any of `haystack`. */
export function matches(needle: string, ...haystack: (string | null)[]): boolean {
  const query = needle.trim().toLowerCase();
  return !query || haystack.some((text) => text?.toLowerCase().includes(query));
}
