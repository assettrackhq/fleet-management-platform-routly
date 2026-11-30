import { toDateInputValue } from '@/lib/dates';

export interface WeekRange {
  /** The local Monday the week starts on, `YYYY-MM-DD`. */
  key: string;
  /** The week clipped to the requested period. */
  from: string;
  to: string;
}

function localDay(value: string): Date {
  return new Date(`${value}T00:00:00`);
}

/**
 * The local Monday of a `YYYY-MM-DD` day, as a date field holds it. Built
 * with `toDateInputValue`, never `toISOString()` — east of Greenwich local
 * midnight is the previous day in UTC, and every Monday read as a Sunday.
 */
export function weekStart(day: string): string {
  const date = localDay(day);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return toDateInputValue(date);
}

/** Monday-based weeks covering `from..to`, each clipped to the period. */
export function weekRanges(from: string, to: string): WeekRange[] {
  const weeks: WeekRange[] = [];
  let monday = localDay(weekStart(from));
  while (toDateInputValue(monday) <= to) {
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const key = toDateInputValue(monday);
    const end = toDateInputValue(sunday);
    weeks.push({ key, from: key < from ? from : key, to: end > to ? to : end });
    const next = new Date(monday);
    next.setDate(monday.getDate() + 7);
    monday = next;
  }
  return weeks;
}
