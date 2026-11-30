import { describe, expect, it } from 'vitest';
import { daysInRange, PERIOD_KEYS, previousRangeFor, rangeFor } from './range';

const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

/**
 * Every figure on the reporting screens is measured against the window these
 * return, so a window that overlaps the current one — or leaves a day between
 * them — quietly makes every percentage on those screens wrong.
 */
describe('previousRangeFor', () => {
  it('ends where the current window starts, so no day is counted twice or missed', () => {
    for (const { value } of PERIOD_KEYS) {
      // Within a moment rather than to the millisecond: both are anchored to
      // `now`, and the two calls do not happen in the same one.
      const gap = Date.parse(rangeFor(value).from) - Date.parse(previousRangeFor(value).to);
      expect(Math.abs(gap)).toBeLessThan(1000);
    }
  });

  it('covers the same span as the window it precedes', () => {
    for (const { value } of PERIOD_KEYS) {
      if (value === 'today') continue;
      const current = rangeFor(value);
      const before = previousRangeFor(value);
      // Within an hour rather than exactly: both windows are counted in
      // calendar days, so one of them crossing a clock change makes it an
      // hour shorter. A week is still a week, which is what a reader means.
      expect(days(before.from, before.to)).toBeCloseTo(days(current.from, current.to), 1);
    }
  });

  it('makes the day before today a whole day, not the same hours shifted back', () => {
    const before = previousRangeFor('today');
    expect(days(before.from, before.to)).toBe(1);
    expect(new Date(before.from).getHours()).toBe(0);
  });

  it('never runs into the future', () => {
    for (const { value } of PERIOD_KEYS) {
      expect(Date.parse(previousRangeFor(value).to)).toBeLessThanOrEqual(Date.now());
    }
  });
});

/**
 * A chart of a week has seven bars whatever the API found. Drawn from the rows
 * alone, a fleet that reported on two days looked like a quiet week rather
 * than a week with five days missing from it.
 */
describe('daysInRange', () => {
  it('covers both ends of the window', () => {
    expect(daysInRange('2026-08-20T00:00:00', '2026-08-26T00:00:00')).toEqual([
      '2026-08-20',
      '2026-08-21',
      '2026-08-22',
      '2026-08-23',
      '2026-08-24',
      '2026-08-25',
      '2026-08-26',
    ]);
  });

  // Eight, not seven: `rangeFor('week')` runs back from the current moment, so
  // it touches part of the day eight days ago as well. The chart drops that
  // leading partial day; this reports what the window really covers.
  it('counts every calendar day the window touches, including a partial one', () => {
    expect(daysInRange(rangeFor('week').from, rangeFor('week').to)).toHaveLength(8);
  });

  it('gives today exactly one day', () => {
    expect(daysInRange(rangeFor('today').from, rangeFor('today').to)).toHaveLength(1);
  });

  it('crosses a month, and a leap day', () => {
    expect(daysInRange('2028-02-27T00:00:00', '2028-03-01T00:00:00')).toEqual([
      '2028-02-27',
      '2028-02-28',
      '2028-02-29',
      '2028-03-01',
    ]);
  });

  it('gives a single day one entry rather than none', () => {
    expect(daysInRange('2026-08-26T00:00:00', '2026-08-26T23:59:59')).toEqual(['2026-08-26']);
  });
});
