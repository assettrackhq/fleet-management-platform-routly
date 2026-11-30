import { daysInRange } from '@/lib/range';

/**
 * A day-by-day series for `BarSeries`, from a reporting endpoint's rows.
 *
 * Two things this gets right that the screens each got wrong on their own.
 *
 * The endpoint answers only about days it found something on, so charting its
 * rows directly draws a week the fleet reported on twice as two bars side by
 * side — a quiet week rather than a week mostly missing. The days come from the
 * window; the values come from whatever was found.
 *
 * And the window runs back from the current moment, so it clips the day at its
 * far end. Drawn, that day is short because it is short, which reads as a quiet
 * day rather than a partial one — and it puts eight bars under a heading that
 * says seven. The series starts at the first whole day instead.
 */

/**
 * How a day is labelled under a bar, and named above the chart.
 *
 * A weekday initial places a bar in a week; across ninety of them the same
 * seven letters repeating say nothing, so a long window is labelled by date
 * instead. Either way the header spells the day out in full when the bar is
 * the one being read.
 */
const dayLabel = (iso: string, locale: string, span: number) =>
  new Date(iso).toLocaleDateString(
    locale,
    span > 14 ? { day: 'numeric', month: 'short' } : { weekday: 'narrow' }
  );

const dayTitle = (iso: string, locale: string) =>
  new Date(iso).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'short' });

export interface DayRow {
  date?: string;
  fuelConsumed: number;
}

export interface DayBar {
  label: string;
  title?: string;
  value: number;
}

export function dailySeries(
  rows: DayRow[] | undefined,
  range: { from: string; to: string },
  locale: string
): DayBar[] {
  const found = new Map(
    (rows ?? []).filter((row) => row.date).map((row) => [row.date, row.fuelConsumed])
  );

  const touched = daysInRange(range.from, range.to);
  const days =
    touched.length > 1 && new Date(range.from).getHours() !== 0 ? touched.slice(1) : touched;

  return days.map((date) => ({
    label: dayLabel(date, locale, days.length),
    title: dayTitle(date, locale),
    value: found.get(date) ?? 0,
  }));
}
