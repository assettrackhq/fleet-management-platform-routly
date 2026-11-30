import type { FuelQualityLabel } from './types.js';

export const MIN_FUEL_POINTS = 10;
/**
 * How long a cached fuel aggregation is served for, and how coarsely its window
 * is keyed.
 *
 * The window is bucketed because a key carrying `from` and `to` verbatim never
 * hits: every client derives them from `now` to the millisecond, so no two
 * requests ask the same question twice and the cache serves nothing, whatever
 * its TTL.
 *
 * Bucketing is a trade: a hit means answering with a window that is not quite
 * the one asked for. So the bucket is a minute — long enough for one screen's half-dozen
 * calls and for everybody looking at the same fleet at the same time, short
 * enough that the figures are never more than a minute behind. The TTL only
 * has to outlive the bucket; five minutes keeps expired keys from piling up.
 */
export const FUEL_CACHE_BUCKET_SECONDS = 60;
export const FUEL_CACHE_TTL = 5 * 60;

export const QUALITY_RANK: Record<FuelQualityLabel, number> = {
  NO_DATA: 0,
  LIMITED: 1,
  GOOD: 2,
};
