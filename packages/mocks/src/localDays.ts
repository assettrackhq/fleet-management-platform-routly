/**
 * Calendar-day arithmetic in the viewer's zone. A day is not always 24 hours:
 * the one a clock goes back on has 25, the one it goes forward on 23, so a
 * fixed 86 400 000 ms step from local midnight drifts an hour off midnight
 * after a daylight-saving change.
 */

/** The same wall-clock time `days` calendar days later (earlier when negative). */
export function addLocalDays(time: number, days: number): number {
  const date = new Date(time);
  date.setDate(date.getDate() + days);
  return date.getTime();
}

/** Local midnight of the day `time` falls on, moved by `days` calendar days. */
export function localMidnight(time: number, days = 0): number {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return addLocalDays(date.getTime(), days);
}
