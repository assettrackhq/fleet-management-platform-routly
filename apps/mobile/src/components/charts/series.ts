import type { BarPoint } from './BarSeries';

/**
 * What a series says about itself.
 *
 * Kept out of the chart because these are the three facts the chart is drawn
 * from — how tall the tallest bar is, where the middle sits, which one to
 * name — and none of them are about drawing. A flat series and an empty one
 * are the two that would divide by zero.
 */

export interface SeriesStats {
  max: number;
  mean: number;
  /** Index of the tallest bar. The first of them, if several tie. */
  peak: number;
  /**
   * What the bars are measured against. A series of nothing but zeroes has no
   * height to share out, so it is drawn against one rather than against zero.
   */
  ceiling: number;
}

export function statsFor(data: BarPoint[]): SeriesStats | null {
  if (data.length === 0) return null;

  const values = data.map((point) => point.value);
  const max = Math.max(...values);

  return {
    max,
    mean: values.reduce((total, value) => total + value, 0) / values.length,
    peak: values.indexOf(max),
    ceiling: max > 0 ? max : 1,
  };
}

/**
 * Which bars carry a label, and how many bars each label spans.
 *
 * One cell per label rather than per bar: across ninety days a bar is four
 * points wide, and a label centred in one is clipped by its neighbours.
 */
export function ticksFor(count: number, maxLabels: number): Array<{ index: number; span: number }> {
  const every = Math.max(1, Math.ceil(count / maxLabels));

  return Array.from({ length: count }).reduce<Array<{ index: number; span: number }>>(
    (ticks, _, index) => {
      if (index % every === 0) ticks.push({ index, span: 0 });
      ticks[ticks.length - 1].span += 1;
      return ticks;
    },
    []
  );
}
