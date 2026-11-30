export type { PositionData } from '../../services/vehicleStatus.js';
export { computeVehicleStatus, getOfflineThresholdMs } from '../../services/vehicleStatus.js';

// Constants
export const MAX_TRACK_RANGE_MS = 31 * 24 * 60 * 60 * 1000;

export function resolveDayRange(date?: string): {
  start: Date;
  endExclusive: Date;
  endInclusive: Date;
} {
  const base = date ? new Date(date) : new Date();
  if (Number.isNaN(base.getTime())) {
    throw new Error('Invalid date');
  }

  const start = new Date(base);
  start.setHours(0, 0, 0, 0);

  const endExclusive = new Date(start);
  endExclusive.setDate(endExclusive.getDate() + 1);

  const endInclusive = new Date(endExclusive.getTime() - 1);

  return { start, endExclusive, endInclusive };
}

/**
 * Resolve a date window from an optional range (from/to) or a single day (date).
 * - from/to (inclusive YYYY-MM-DD): spans [from 00:00, to+1day 00:00).
 * - date only: that single calendar day.
 * - nothing: today.
 */
export function resolveRange(opts: { from?: string; to?: string; date?: string }): {
  start: Date;
  endExclusive: Date;
  endInclusive: Date;
} {
  const { from, to, date } = opts;
  if (!from && !to) {
    return resolveDayRange(date);
  }

  const startBase = new Date(from ?? to ?? '');
  const endBase = new Date(to ?? from ?? '');
  if (Number.isNaN(startBase.getTime()) || Number.isNaN(endBase.getTime())) {
    throw new Error('Invalid date range');
  }

  const start = new Date(startBase);
  start.setHours(0, 0, 0, 0);

  const endExclusive = new Date(endBase);
  endExclusive.setHours(0, 0, 0, 0);
  endExclusive.setDate(endExclusive.getDate() + 1);

  const endInclusive = new Date(endExclusive.getTime() - 1);

  return { start, endExclusive, endInclusive };
}
