import { Readable } from 'node:stream';
import type { FastifyInstance } from 'fastify';
import type Redis from 'ioredis';
import { describe, expect, it, vi } from 'vitest';
import { createCache } from '../redis/cache.js';

/**
 * Dropping a set of cached values.
 *
 * ioredis applies `keyPrefix` to every command except SCAN: the pattern is sent
 * as written and the keys come back with the prefix still attached. This
 * matched `cache:…` against keys stored as `routly:cache:…`, so invalidation
 * deleted nothing and did so quietly — the caller was told how many keys it had
 * removed, and the answer was always zero.
 */

const KEY_PREFIX = 'routly:';

function redisWith(storedKeys: string[]) {
  const deleted: string[][] = [];
  const scanned: string[] = [];

  const redis = {
    options: { keyPrefix: KEY_PREFIX },
    scanStream: ({ match }: { match: string }) => {
      scanned.push(match);
      // Redis matches the stored key in full, prefix included.
      const pattern = new RegExp(
        `^${match.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`
      );
      const hits = storedKeys.filter((key) => pattern.test(key));
      return Readable.from(hits.length > 0 ? [hits] : []);
    },
    del: vi.fn(async (...keys: string[]) => {
      deleted.push(keys);
      return keys.length;
    }),
  } as unknown as Redis;

  const logger = { warn: vi.fn() } as unknown as FastifyInstance['log'];
  return { cache: createCache(redis, logger), deleted, scanned };
}

describe('cache invalidation by pattern', () => {
  it('looks for keys under the prefix they are actually stored with', async () => {
    const { cache, scanned } = redisWith([]);

    await cache.invalidatePattern('vehicles:list:org-1:*');

    expect(scanned).toEqual(['routly:cache:vehicles:list:org-1:*']);
  });

  it('deletes what it found, and reports the count', async () => {
    const { cache, deleted } = redisWith([
      'routly:cache:vehicles:list:org-1:p1',
      'routly:cache:vehicles:list:org-1:p2',
      'routly:cache:vehicles:list:org-2:p1',
    ]);

    const removed = await cache.invalidatePattern('vehicles:list:org-1:*');

    expect(removed).toBe(2);
    // Stripped again for DEL, which re-applies the prefix itself.
    expect(deleted.flat()).toEqual([
      'cache:vehicles:list:org-1:p1',
      'cache:vehicles:list:org-1:p2',
    ]);
  });

  it('leaves other organisations alone', async () => {
    const { cache, deleted } = redisWith([
      'routly:cache:vehicles:list:org-1:p1',
      'routly:cache:vehicles:list:org-2:p1',
    ]);

    await cache.invalidatePattern('vehicles:list:org-2:*');

    expect(deleted.flat()).toEqual(['cache:vehicles:list:org-2:p1']);
  });

  it('does nothing, quietly, when nothing matches', async () => {
    const { cache, deleted } = redisWith(['routly:cache:settings:org-1:status']);

    const removed = await cache.invalidatePattern('vehicles:list:*');

    expect(removed).toBe(0);
    expect(deleted).toEqual([]);
  });
});
