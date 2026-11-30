/**
 * The windows every reporting screen is looked at through.
 *
 * Trips, fuel and driver scores all ask the same question — "over what period"
 * — and each had started answering it differently. One list of periods means a
 * reader who learns it on one screen has learned it on all of them, and one
 * conversion means "today" cannot mean midnight on one screen and twenty-four
 * hours ago on another.
 */

export type Period = 'today' | 'week' | 'month' | 'quarter';

const DAYS: Record<Period, number> = { today: 0, week: 7, month: 30, quarter: 90 };

/** Translation keys rather than words: the labels are resolved at render. */
export const PERIOD_KEYS: ReadonlyArray<{ value: Period; key: string }> = [
  { value: 'today', key: 'common.today' },
  { value: 'week', key: 'common.days7' },
  { value: 'month', key: 'common.days30' },
  { value: 'quarter', key: 'common.days90' },
];

/** `today` runs from local midnight; the rest run back from now. */
export function rangeFor(period: Period): { from: string; to: string } {
  const now = new Date();
  const from = new Date(now);
  const days = DAYS[period];
  if (days === 0) from.setHours(0, 0, 0, 0);
  else from.setDate(from.getDate() - days);
  return { from: from.toISOString(), to: now.toISOString() };
}

/**
 * The window of the same length immediately before this one.
 *
 * What every figure on the reporting screens is compared against. It ends
 * where the current window starts rather than a period ago, so the two abut
 * and no day is counted twice or missed — which matters most for `today`,
 * where "yesterday" has to mean the whole of yesterday and not the same
 * twenty-four hours shifted back.
 */
export function previousRangeFor(period: Period): { from: string; to: string } {
  const current = rangeFor(period);
  const to = new Date(current.from);
  const from = new Date(to);

  if (DAYS[period] === 0) from.setDate(from.getDate() - 1);
  else from.setDate(from.getDate() - DAYS[period]);

  return { from: from.toISOString(), to: to.toISOString() };
}

/**
 * Every calendar day the window covers, as `YYYY-MM-DD`.
 *
 * A reporting endpoint answers with the days it has rows for, which is not the
 * same as the days the reader asked about. Charted directly, a week in which a
 * fleet reported on two days is drawn as two bars side by side — it looks like
 * a quiet week rather than a week with five days missing from it. The days
 * have to come from the window; the values come from whatever the API found.
 */
export function daysInRange(from: string, to: string): string[] {
  const days: string[] = [];
  const cursor = new Date(from);
  const last = new Date(to);
  // Noon at both ends: a day never crosses a clock change here, and comparing
  // the same hour on each side keeps the final day in rather than one short.
  cursor.setHours(12, 0, 0, 0);
  last.setHours(12, 0, 0, 0);

  while (cursor <= last && days.length < 400) {
    const month = String(cursor.getMonth() + 1).padStart(2, '0');
    const day = String(cursor.getDate()).padStart(2, '0');
    days.push(`${cursor.getFullYear()}-${month}-${day}`);
    cursor.setDate(cursor.getDate() + 1);
  }

  return days;
}
