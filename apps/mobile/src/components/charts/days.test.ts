import { describe, expect, it } from 'vitest';
import { dailySeries } from './days';

/**
 * Both reporting screens built this inline and both got it wrong the same way,
 * which is why it is one function with one test rather than two of each.
 */
describe('dailySeries', () => {
  const week = { from: '2026-08-19T15:00:00', to: '2026-08-26T15:00:00' };

  it('draws a bar for every whole day of the window, not only the days with rows', () => {
    const series = dailySeries([{ date: '2026-08-25', fuelConsumed: 1583 }], week, 'en-GB');
    expect(series).toHaveLength(7);
    expect(series.map((bar) => bar.value)).toEqual([0, 0, 0, 0, 0, 1583, 0]);
  });

  it('drops the partial day the window opens in, so seven days draw seven bars', () => {
    // The window starts at 15:00 eight days back; that day is not a whole one.
    expect(dailySeries([], week, 'en-GB').map((bar) => bar.label)).toEqual([
      'T',
      'F',
      'S',
      'S',
      'M',
      'T',
      'W',
    ]);
  });

  it('keeps a window that opens at midnight whole', () => {
    const series = dailySeries(
      [],
      { from: '2026-08-26T00:00:00', to: '2026-08-26T23:59:59' },
      'en-GB'
    );
    expect(series).toHaveLength(1);
  });

  it('names each bar in full for the header to read', () => {
    const [first] = dailySeries([], week, 'en-GB');
    expect(first.title).toBe('Thursday 20 Aug');
  });

  it('has something to draw before any rows arrive', () => {
    expect(dailySeries(undefined, week, 'en-GB')).toHaveLength(7);
  });
});
