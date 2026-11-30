import type { FastifyInstance } from 'fastify';
import type Redis from 'ioredis';
import type { CacheHelper } from './types.js';

/**
 * A key's generation: a token every `delete` replaces. `getOrSet` reads it
 * before its factory runs and stores the result only if it is unchanged
 * afterwards.
 *
 * note: the cache lives in Redis, so a delete already reaches every backend
 * process — the next batch's existing cache read misses and reloads. What it
 * did not cover is a reload in another process that read the database before
 * the write committed and stored that snapshot after the delete, serving it
 * for the key's whole TTL (60 s for ingest's device index). The generation
 * closes that, at two Redis reads per cache miss and none per hit, so ingest
 * pays nothing per message. `invalidatePattern` does not bump generations;
 * the keys it drops keep the TTL as their staleness ceiling.
 */
const generationKey = (key: string) => `cache-gen:${key}`;
const GENERATION_TTL_SECONDS = 24 * 60 * 60;

export function createCache(redis: Redis, logger: FastifyInstance['log']): CacheHelper {
  const pendingFactories = new Map<string, Promise<unknown>>();

  return {
    async get<T>(key: string): Promise<T | null> {
      const data = await redis.get(`cache:${key}`);
      if (!data) return null;
      try {
        return JSON.parse(data) as T;
      } catch (error) {
        logger.warn({ key, error }, 'Failed to parse cache JSON, returning null');
        return null;
      }
    },

    async set<T>(key: string, value: T, ttlSeconds: number = 300): Promise<void> {
      await redis.setex(`cache:${key}`, ttlSeconds, JSON.stringify(value));
    },

    async delete(key: string): Promise<void> {
      await redis
        .pipeline()
        .del(`cache:${key}`)
        .setex(generationKey(key), GENERATION_TTL_SECONDS, `${Date.now()}:${Math.random()}`)
        .exec();
    },

    async getOrSet<T>(
      key: string,
      factory: () => Promise<T>,
      ttlSeconds: number = 300
    ): Promise<T> {
      const cached = await this.get<T>(key);
      if (cached !== null) {
        return cached;
      }

      const pendingKey = `cache:${key}`;
      const pending = pendingFactories.get(pendingKey);
      if (pending) {
        return pending as Promise<T>;
      }

      const factoryPromise = (async () => {
        const generation = await redis.get(generationKey(key));
        const value = await factory();
        // Deleted while this was loading: the value may predate the write.
        if ((await redis.get(generationKey(key))) === generation) {
          await this.set(key, value, ttlSeconds);
        }
        return value;
      })().finally(() => {
        pendingFactories.delete(pendingKey);
      });

      pendingFactories.set(pendingKey, factoryPromise);
      return factoryPromise;
    },

    /**
     * Drop every cached value whose key matches.
     *
     * SCAN is the one ioredis command that does not apply `keyPrefix`: the
     * pattern goes to Redis as written and the keys come back with the prefix
     * still on them. This matched `cache:…` against keys stored as
     * `routly:cache:…` and so deleted nothing, ever — which is why changing an
     * organisation's offline threshold did not take effect until the entry
     * expired on its own.
     */
    async invalidatePattern(pattern: string, batchSize: number = 100): Promise<number> {
      const keyPrefix = redis.options.keyPrefix ?? '';
      const fullPattern = `${keyPrefix}cache:${pattern}`;
      let deletedCount = 0;

      const stream = redis.scanStream({
        match: fullPattern,
        count: batchSize,
      });

      const keysToDelete: string[] = [];

      await new Promise<void>((resolve, reject) => {
        stream.on('data', (batch: string[]) => {
          keysToDelete.push(...batch);
        });
        stream.on('end', () => resolve());
        stream.on('error', (err) => reject(err));
      });

      if (keysToDelete.length > 0) {
        // DEL *does* apply the prefix, so it has to come back off first —
        // otherwise every key is asked for as `routly:routly:…`.
        const unprefixed = keyPrefix
          ? keysToDelete.map((key) =>
              key.startsWith(keyPrefix) ? key.slice(keyPrefix.length) : key
            )
          : keysToDelete;

        for (let i = 0; i < unprefixed.length; i += batchSize) {
          const batch = unprefixed.slice(i, i + batchSize);
          await redis.del(...batch);
          deletedCount += batch.length;
        }
      }

      return deletedCount;
    },
  };
}
