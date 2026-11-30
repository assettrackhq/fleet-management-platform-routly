import type { FastifyInstance } from 'fastify';
import type Redis from 'ioredis';
import { stateKey } from './stateKeys.js';
import type { DurableState, DurableStates } from './types.js';

/** Present once Redis holds everything the durable store does; absent after a flush. */
const HYDRATED_KEY = 'state-hydrated';
const HYDRATING_LOCK_KEY = 'state-hydrating';
/** How long one answer to "is Redis complete?" is trusted. */
const HYDRATED_CHECK_MS = 2000;

/**
 * Refills Redis from the durable store when it was flushed. `getDurable` is read
 * on every call because the store is attached after the manager is created.
 */
export function createHydrator(
  redis: Redis,
  logger: FastifyInstance['log'],
  getDurable: () => DurableStates | null
): () => Promise<void> {
  let checkedAt = 0;

  /**
   * After a Redis flush or a cold start, refills it from the durable store
   * before the first read, so open intervals survive. One instance does it
   * (a lock); the rest read what is there.
   */
  const ensureHydrated = async (): Promise<void> => {
    const durable = getDurable();
    if (!durable || Date.now() - checkedAt < HYDRATED_CHECK_MS) return;
    checkedAt = Date.now();
    if (await redis.get(HYDRATED_KEY)) return;
    if ((await redis.set(HYDRATING_LOCK_KEY, '1', 'EX', 120, 'NX')) !== 'OK') return;
    try {
      let after: { calculatorName: string; deviceKey: string } | null = null;
      for (;;) {
        const now = new Date();
        const page: DurableState[] = await durable.loadPage(after, now);
        if (page.length === 0) break;
        const pipeline = redis.pipeline();
        for (const row of page) {
          const key = stateKey(row.calculatorName, row.deviceKey);
          const json = JSON.stringify(row.state);
          if (row.expiresAt) {
            const seconds = Math.ceil((row.expiresAt.getTime() - now.getTime()) / 1000);
            if (seconds > 0) pipeline.setex(key, seconds, json);
          } else {
            pipeline.set(key, json);
          }
        }
        await pipeline.exec();
        const last: DurableState = page[page.length - 1];
        after = { calculatorName: last.calculatorName, deviceKey: last.deviceKey };
      }
      await redis.set(HYDRATED_KEY, new Date().toISOString());
    } catch (error) {
      logger.warn({ err: error }, 'Failed to restore calculator state from the durable store');
    } finally {
      await redis.del(HYDRATING_LOCK_KEY);
    }
  };

  return ensureHydrated;
}
