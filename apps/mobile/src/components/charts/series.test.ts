import { describe, expect, it } from 'vitest';
import { statsFor, ticksFor } from './series';

const series = (...values: number[]) => values.map((value, i) => ({ label: String(i), value }));

describe('statsFor', () => {
  it('finds the tallest bar, and names the first of a tie', () => {
    expect(statsFor(series(1, 9, 4, 9))).toMatchObject({ max: 9, peak: 1 });
  });

  it('averages what is there', () => {
    expect(statsFor(series(2, 4, 6))?.mean).toBe(4);
  });

  it('gives a series of nothing a ceiling to be measured against', () => {
    // Otherwise every bar's height is a division by zero.
    expect(statsFor(series(0, 0, 0))?.ceiling).toBe(1);
  });

  it('has nothing to say about an empty series', () => {
    expect(statsFor([])).toBeNull();
  });
});

describe('ticksFor', () => {
  it('labels every bar while they all fit', () => {
    expect(ticksFor(5, 7).map((t) => t.index)).toEqual([0, 1, 2, 3, 4]);
  });

  it('thins the labels out once they do not', () => {
    expect(ticksFor(90, 7)).toHaveLength(7);
  });

  it('covers every bar exactly once, so the labels line up with them', () => {
    for (const count of [1, 5, 14, 30, 90]) {
      const spans = ticksFor(count, 7).reduce((total, tick) => total + tick.span, 0);
      expect(spans).toBe(count);
    }
  });

  it('has nothing to label when there is nothing', () => {
    expect(ticksFor(0, 7)).toEqual([]);
  });
});
