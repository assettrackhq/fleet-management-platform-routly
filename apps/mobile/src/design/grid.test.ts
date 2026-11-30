import { describe, expect, it } from 'vitest';
import { STAT_WIDTH, statColumnsFor } from './grid';

/**
 * The reporting screens all lay their figures out through this, and getting it
 * wrong is not a styling complaint: at the accessibility text sizes a two-up
 * grid on a phone drew `18,686 L` at a tenth of the size of the word FUEL
 * above it, because the figure was the only thing on the card allowed to
 * shrink. One column per figure is what fixes that, and this is the rule that
 * decides when one column starts.
 */

/** Points across, as `useLayout` hands them over — already capped at 640. */
const PHONE = 402;
const TABLET = 640;

/** iOS body-text multipliers, from the Settings slider. */
const SIZE_S = 0.882;
const SIZE_L = 1;
const SIZE_XXL = 1.235;
const SIZE_XXXL = 1.353;
const SIZE_AX1 = 1.647;
const SIZE_AX5 = 3.118;

describe('statColumnsFor', () => {
  it('puts two figures across a phone and four across a tablet at the default size', () => {
    expect(statColumnsFor(PHONE, SIZE_L)).toBe(2);
    expect(statColumnsFor(TABLET, SIZE_L)).toBe(4);
  });

  it('does not add columns for a reader who asked for smaller text', () => {
    expect(statColumnsFor(PHONE, SIZE_S)).toBe(2);
    expect(statColumnsFor(TABLET, SIZE_S)).toBe(4);
  });

  it('gives up the second column on a phone at the top of the ordinary range', () => {
    // XXL still fits two; XXXL is where 150 points per figure stops being
    // available, one size before the accessibility range begins.
    expect(statColumnsFor(PHONE, SIZE_XXL)).toBe(2);
    expect(statColumnsFor(PHONE, SIZE_XXXL)).toBe(1);
  });

  it('drops a phone to one figure per row at the accessibility sizes', () => {
    expect(statColumnsFor(PHONE, SIZE_AX1)).toBe(1);
    expect(statColumnsFor(PHONE, SIZE_AX5)).toBe(1);
  });

  it('takes a tablet down a step rather than to one, which it still has room for', () => {
    expect(statColumnsFor(TABLET, SIZE_AX1)).toBe(2);
    expect(statColumnsFor(TABLET, SIZE_AX5)).toBe(1);
  });

  it('never returns a width the grid cannot use', () => {
    for (const width of [320, PHONE, 520, TABLET]) {
      for (const scale of [SIZE_S, SIZE_L, SIZE_XXL, SIZE_XXXL, SIZE_AX1, SIZE_AX5]) {
        expect(STAT_WIDTH[statColumnsFor(width, scale)]).toBeTruthy();
      }
    }
  });
});
