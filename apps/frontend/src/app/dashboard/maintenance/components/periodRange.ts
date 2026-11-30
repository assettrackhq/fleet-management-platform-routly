import { toDateInputValue } from '@/lib/dates';

/** The last `days` days up to today, as the calendar days a date input holds. */
export function presetRange(days: string): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to.getTime() - Number(days) * 86_400_000);
  return { from: toDateInputValue(from), to: toDateInputValue(to) };
}

/** A complete `YYYY-MM-DD` that names a real day; a cleared or half-typed input is not one. */
export function isCalendarDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return !Number.isNaN(new Date(`${value}T00:00:00`).getTime());
}
