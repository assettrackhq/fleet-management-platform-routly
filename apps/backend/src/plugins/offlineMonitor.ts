import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { config } from '../config/env.js';
import { OfflineMonitor } from '../services/offline/monitor.js';

/**
 * The timer behind the `offline` Activity.
 *
 * Offline is the absence of a message, and absence does not arrive — so
 * something has to ask. A minute, because the shortest threshold a fleet can
 * set is one; the row is backdated to the last message, so the cadence does
 * not show up in the data. The next message closes the row on ingest.
 *
 * One instance per tick under a Redis lock, which only saves the work: the
 * monitor itself is idempotent (see `services/offline/monitor.ts`).
 *
 * Off under `NODE_ENV=test` unless `OFFLINE_MONITOR=true`, so an integration
 * test with day-old fixtures never finds rows it did not ask for; the tests
 * call `runOfflineMonitor` by hand. `OFFLINE_MONITOR=false` turns it off
 * anywhere.
 */
const TICK_MS = 60 * 1000;
const LOCK_KEY = 'routly:offline-monitor';
/** Shorter than the tick, so a crashed holder never skips more than one. */
const LOCK_SECONDS = 50;

interface RedisLike {
  set(key: string, value: string, mode: 'EX', seconds: number, flag: 'NX'): Promise<string | null>;
}

/** Redis if it is there; a single instance without it is still safe. */
async function claimTick(fastify: FastifyInstance): Promise<boolean> {
  const redis = (fastify as unknown as { redis?: RedisLike }).redis;
  if (!redis) return true;
  return (await redis.set(LOCK_KEY, '1', 'EX', LOCK_SECONDS, 'NX')) === 'OK';
}

async function offlineMonitorPlugin(fastify: FastifyInstance): Promise<void> {
  const monitor = new OfflineMonitor(fastify);

  const run = async (now?: Date) => {
    try {
      const result = await monitor.run(now);
      if (result.opened > 0 || result.closed > 0) {
        fastify.log.debug(result, 'Offline monitor');
      }
    } catch (error) {
      // A failing tick must never take the process down with it.
      fastify.log.error({ err: error }, 'Offline monitor tick failed');
    }
  };

  fastify.decorate('runOfflineMonitor', run);
  if (!config.OFFLINE_MONITOR) return;

  const timer = setInterval(() => {
    void claimTick(fastify)
      .then((claimed) => (claimed ? run() : undefined))
      .catch((error: unknown) => fastify.log.error({ err: error }, 'Offline monitor lock failed'));
  }, TICK_MS);
  timer.unref();
  fastify.addHook('onClose', async () => clearInterval(timer));
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Exposed so a test or an operator can run it without waiting a minute. */
    runOfflineMonitor: (now?: Date) => Promise<void>;
  }
}

export default fp(offlineMonitorPlugin, {
  name: 'offline-monitor',
  dependencies: ['prisma'],
  fastify: '5.x',
});
