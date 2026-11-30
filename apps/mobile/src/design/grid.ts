/**
 * How many figures fit across a row.
 *
 * Its own file, and free of React Native, because it is the only part of the
 * layout worth arguing about and an argument about a hook has to be had
 * through a renderer. `useLayout` calls it; `grid.test.ts` calls it directly.
 */

/** Under this a figure and its unit stop fitting on one line, at text size L. */
const MIN_FIGURE_WIDTH = 150;

export type StatColumns = 1 | 2 | 4;

/** The width of one cell of a `statColumns` row. */
export const STAT_WIDTH: Record<StatColumns, string> = {
  1: 'w-full',
  2: 'w-1/2',
  4: 'w-1/4',
};

/**
 * Figures across `contentWidth` at the reader's Dynamic Type multiplier.
 *
 * How wide a column has to be depends on the text size as much as on the
 * device: `87,893 km` at the largest accessibility size is most of a phone on
 * its own. Below text size L nothing shrinks — somebody who asked for small
 * text has not asked for four columns on a phone.
 */
export function statColumnsFor(contentWidth: number, fontScale: number): StatColumns {
  const figureWidth = MIN_FIGURE_WIDTH * Math.max(1, fontScale);
  if (contentWidth >= 4 * figureWidth) return 4;
  if (contentWidth >= 2 * figureWidth) return 2;
  return 1;
}
