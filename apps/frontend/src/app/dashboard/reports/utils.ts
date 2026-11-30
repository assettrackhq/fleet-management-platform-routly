import type { EventType as ApiEventType, RowGroupBy as ApiRowGroupBy } from '@/lib/api';
import type { DateRange, EventType, ReportType, RowGroupBy } from './types';

/**
 * EVENTS rows are a flat feed, not a pivot: grouping is always by day.
 * One helper for all three call sites (live builder, replay-from-config,
 * saved config) so they cannot disagree again.
 */
export const mapRowGroupBy = (reportType: ReportType, value: RowGroupBy): ApiRowGroupBy => {
  if (reportType === 'EVENTS') return 'DATE';
  const mapping: Record<Exclude<RowGroupBy, 'date'>, ApiRowGroupBy> = {
    vehicle: 'VEHICLE',
    driver: 'DRIVER',
    group: 'VEHICLE_GROUP',
  };
  return value === 'date' ? 'DATE' : mapping[value];
};

/**
 * The picker offers API slugs (`et.slug`: `trip-end`, `speeding`,
 * `harsh-braking`) while the presets and the old defaults name DB codes
 * (`TRIP_END`). The backend's `mapSlugToEventTypes` lowercases and appends
 * `_END` only for the bare bases `trip`/`speeding`/`idle` — a kebab slug like
 * `trip-end` would sail through as `TRIP-END` and match nothing. So the
 * builder speaks DB codes: dashes to underscores, uppercased, with the three
 * duration bases folded to their completed `_END` form, mirroring the server.
 */
const DURATION_BASES: Record<string, ApiEventType> = {
  trip: 'TRIP_END',
  speeding: 'SPEEDING_END',
  idle: 'IDLE_END',
  idling: 'IDLE_END',
};

export const mapEventType = (value: EventType): ApiEventType => {
  const snake = value
    .trim()
    .replace(/[-\s]+/g, '_')
    .toUpperCase();
  if (snake.endsWith('_START') || snake.endsWith('_END')) return snake as ApiEventType;
  return DURATION_BASES[snake.toLowerCase()] ?? (snake as ApiEventType);
};

/**
 * The picker's `YYYY-MM-DD` strings as UTC instants, both from local wall
 * time: a bare date parses as UTC midnight while `T23:59:59` parses as local,
 * so mixing the two shifts the window's start by the timezone offset. The
 * window covers the whole end day, up to but including its last second.
 */
export function buildDateBounds(range: DateRange): { from: string; to: string } {
  return {
    from: new Date(`${range.from}T00:00:00`).toISOString(),
    to: new Date(`${range.to}T23:59:59`).toISOString(),
  };
}

/** `type="time"` usually guarantees this, but typed input can escape it. */
export function isValidScheduleTime(time: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}
