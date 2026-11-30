import { describe, expect, it } from 'vitest';
import { FUEL_CACHE_BUCKET_SECONDS, FUEL_CACHE_TTL } from '../constants.js';
import { cacheWindow } from '../utils.js';

/**
 * The cache that never cached anything.
 *
 * `fuel:overview` and `fuel:timeseries` carried `from` and `to` verbatim, and
 * every client derives those from `now` to the millisecond. No two requests
 * ever asked the same question twice, so an hour-long TTL served nothing —
 * every load of the Insights screen recomputed half a dozen aggregations from
 * scratch, and so did the next reader a second later.
 */
describe('cacheWindow', () => {
  it('gives two callers a second apart the same key', () => {
    expect(cacheWindow('2026-08-27T10:15:03.123Z')).toBe(cacheWindow('2026-08-27T10:15:04.987Z'));
  });

  it('does not merge one bucket into the next', () => {
    expect(cacheWindow('2026-08-27T10:15:59.999Z')).not.toBe(
      cacheWindow('2026-08-27T10:16:00.000Z')
    );
  });

  it('rounds down, so a key never describes a window that has not happened', () => {
    expect(cacheWindow('2026-08-27T10:15:59.999Z')).toBe('2026-08-27T10:15:00.000Z');
  });

  /** A key that cannot be told apart is worse than one that never matches. */
  it('passes an unparseable value through rather than collapsing it', () => {
    expect(cacheWindow('not a date')).toBe('not a date');
  });

  it('is served for longer than it is keyed, or a hit could never happen', () => {
    expect(FUEL_CACHE_TTL).toBeGreaterThan(FUEL_CACHE_BUCKET_SECONDS);
  });
});
