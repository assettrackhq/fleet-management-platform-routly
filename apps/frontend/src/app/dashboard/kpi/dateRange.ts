import { MAX_DATE_RANGE_DAYS } from '@routly/shared';
import { getDefaultRange } from '@/lib/dates';
import type { CardConfig } from './types';

// One number, agreed with the server — see @routly/shared/limits.
export { MAX_DATE_RANGE_DAYS };

// --- Date helpers ---

export function toIsoStart(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0)).toISOString();
}

export function toIsoEnd(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999)).toISOString();
}

/** A new card follows the last month until someone pins it to dates. */
export const DEFAULT_ROLLING_DAYS = 30;

export function getDefaultDateRange(days = DEFAULT_ROLLING_DAYS) {
  return getDefaultRange(days);
}

/** The days a card covers today: its rolling window if it has one, its pinned dates if not. */
export function resolveDateRange(config: Pick<CardConfig, 'dateRange' | 'rollingDays'>) {
  return config.rollingDays ? getDefaultDateRange(config.rollingDays) : config.dateRange;
}

// --- Date range validation ---

/** Why a range is rejected, named by its `kpiBuilder.*` message key. */
export type DateRangeError = 'invalidDates' | 'fromAfterTo' | 'rangeTooLong';

export function validateDateRange(from: string, to: string): DateRangeError | null {
  const fromDate = parseDateInput(from);
  const toDate = parseDateInput(to);
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) return 'invalidDates';
  if (fromDate > toDate) return 'fromAfterTo';
  const diffDays = (toDate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24);
  if (diffDays > MAX_DATE_RANGE_DAYS) return 'rangeTooLong';
  return null;
}

function parseDateInput(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(NaN);
  const [y, m, d] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
  if (
    parsed.getUTCFullYear() !== y ||
    parsed.getUTCMonth() !== m - 1 ||
    parsed.getUTCDate() !== d
  ) {
    return new Date(NaN);
  }
  return parsed;
}
