/**
 * Document expiry standing, shared by the vehicle card and the driver card.
 *
 * Two bands, the same as the backend watch (`documents.ts`): expired, and
 * expiring within 30 days. The day counts from calendar dates, not
 * timestamps — a date picker writes a day, not a moment.
 */

export const DOCUMENT_EXPIRING_DAYS = 30;

type DocumentStanding = 'unknown' | 'ok' | 'expiring' | 'expired';

export interface DocumentState {
  standing: DocumentStanding;
  /** Whole days until expiry. Negative when expired. Null when unknown. */
  daysUntil: number | null;
}

const DAY_MS = 86_400_000;

function startOfDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

/**
 * The calendar day an expiry names, as local midnight of that day.
 *
 * Dates are stored as UTC midnight. Read through `new Date()` and the local
 * zone, `2026-10-06T00:00:00Z` is the evening of the 5th anywhere west of
 * Greenwich, and every document expired a day early there. The day is the
 * `YYYY-MM-DD` prefix, whatever zone the reader is in.
 */
export function expiryDay(expiry: string | Date | null | undefined): Date | null {
  if (!expiry) return null;
  const iso = expiry instanceof Date ? expiry.toISOString() : expiry;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return null;
  const day = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(day.getTime()) ? null : day;
}

export function documentState(
  expiry: string | Date | null | undefined,
  now: Date = new Date()
): DocumentState {
  const day = expiryDay(expiry);
  if (!day) return { standing: 'unknown', daysUntil: null };
  // Both ends are local midnights, so a 23- or 25-hour day in between leaves
  // the gap an hour off a whole number of days; rounding absorbs it.
  const daysUntil = Math.round((day.getTime() - startOfDay(now).getTime()) / DAY_MS);
  if (daysUntil < 0) return { standing: 'expired', daysUntil };
  if (daysUntil <= DOCUMENT_EXPIRING_DAYS) return { standing: 'expiring', daysUntil };
  return { standing: 'ok', daysUntil };
}
