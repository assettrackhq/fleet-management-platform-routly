import { validationError } from '../../../utils/httpErrors.js';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE_MS = 366 * 24 * 3_600_000;

/** UTC offset (ms) of an IANA zone at an instant, via the built-in Intl API. */
function zoneOffsetMs(timeZone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '0';
  const asUtc = Date.UTC(
    Number(get('year')),
    Number(get('month')) - 1,
    Number(get('day')),
    Number(get('hour')),
    Number(get('minute')),
    Number(get('second'))
  );
  return asUtc - at.getTime();
}

/** Midnight starting a calendar day in the organisation timezone, as UTC. */
function zonedDayStart(dateStr: string, timeZone: string): Date {
  const guess = new Date(`${dateStr}T00:00:00Z`);
  return new Date(guess.getTime() - zoneOffsetMs(timeZone, guess));
}

/**
 * Parse the period. Date-only inputs are calendar days in the organisation
 * timezone; full datetimes are exact instants with an inclusive end (the
 * half-open engine bound gets one extra millisecond). Over 366 days is
 * rejected: the aggregation scans violations, not telemetry, but a fleet
 * report over a year is a different endpoint.
 */
export function parsePeriod(
  fromRaw: string,
  toRaw: string,
  timeZone: string
): { from: Date; toExclusive: Date } {
  let from: Date;
  let toExclusive: Date;
  if (DATE_ONLY.test(fromRaw) && DATE_ONLY.test(toRaw)) {
    from = zonedDayStart(fromRaw, timeZone);
    toExclusive = zonedDayStart(toRaw, timeZone);
    toExclusive = new Date(toExclusive.getTime() + 24 * 3_600_000);
  } else {
    from = new Date(fromRaw);
    const to = new Date(toRaw);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      validationError('Invalid from/to date', [
        { field: 'from', message: 'Invalid date format', code: 'invalid_string' },
        { field: 'to', message: 'Invalid date format', code: 'invalid_string' },
      ]);
    }
    toExclusive = new Date(to.getTime() + 1);
  }
  if (Number.isNaN(from.getTime()) || Number.isNaN(toExclusive.getTime()) || toExclusive <= from) {
    validationError('Invalid from/to date', [
      { field: 'to', message: 'End must be after start', code: 'invalid_range' },
    ]);
  }
  if (toExclusive.getTime() - from.getTime() > MAX_RANGE_MS + 24 * 3_600_000) {
    validationError('Period too long', [
      { field: 'to', message: 'Period must not exceed 366 days', code: 'too_long' },
    ]);
  }
  return { from, toExclusive };
}
