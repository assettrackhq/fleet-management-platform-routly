/**
 * The date fields' `YYYY-MM-DD`, and the API range built from it.
 *
 * Both work in the reader's local calendar. `toISOString()` converts to UTC
 * first, so east of Greenwich after mid-evening "today" came back as tomorrow;
 * and `new Date('2026-10-05')` is UTC midnight, so west of Greenwich a range
 * started on the evening of the day before.
 */

/** A local calendar day as a date field holds it. */
export function toDateInputValue(date: Date): string {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().split('T')[0];
}

/** The last `days` days, as the date fields hold them. */
export function getDefaultRange(days = 7): { from: string; to: string } {
  const today = new Date();
  const fromDate = new Date(today);
  fromDate.setDate(fromDate.getDate() - days);
  return { from: toDateInputValue(fromDate), to: toDateInputValue(today) };
}

/** A bare `YYYY-MM-DD` is parsed as UTC; with a time and no zone, as local. */
function parseLocalDay(value: string): Date {
  return new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
}

/** The first moment of a date field's day, in the reader's zone, as the API takes it. */
export function startOfLocalDay(value: string): string {
  const date = parseLocalDay(value);
  date.setHours(0, 0, 0, 0);
  return date.toISOString();
}

/** The last moment of a date field's day, in the reader's zone, as the API takes it. */
export function endOfLocalDay(value: string): string {
  const date = parseLocalDay(value);
  date.setHours(23, 59, 59, 999);
  return date.toISOString();
}

/** Whole local days, from the first midnight to the last moment of the end day. */
export function toIsoRange(from: string, to: string): { from: string; to: string } {
  return { from: startOfLocalDay(from), to: endOfLocalDay(to) };
}
