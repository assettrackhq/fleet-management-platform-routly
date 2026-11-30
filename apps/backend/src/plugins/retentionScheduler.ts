import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { ensurePartitions } from '../services/partitions.js';
import { isPruningEnabled, prune } from '../services/retention.js';

/**
 * The timer behind the retention rules.
 *
 * `RETENTION_RULES` has said for months how long an audit line, a webhook
 * delivery and a notification are kept, and nothing ever read it: the only
 * caller was an admin endpoint somebody had to press. A policy that never runs
 * is worse than none, because the tables it describes are the ones nobody
 * thinks to check — they look governed.
 *
 * Two things keep this from being alarming. It deletes only the rules that
 * carry a window, and only by date; `prune` has no "delete everything" path.
 * And it stays behind `RETENTION_ENABLED`, because scheduling deletion of
 * production data is a decision for whoever runs it, not for whoever deploys
 * it.
 *
 * The tick is hourly and the lock is held for most of a day, which makes this
 * "about once a day" without a cron parser or a schedule column. Retention is
 * measured in months; nothing here needs to be punctual.
 */

const TICK_MS = 60 * 60 * 1000;
const LOCK_KEY = 'routly:retention:prune';
/** Just under a day, so the next claim lands on the following day's ticks. */
const LOCK_SECONDS = 23 * 60 * 60;

interface RedisLike {
  set(key: string, value: string, mode: 'EX', seconds: number, flag: 'NX'): Promise<string | null>;
}

/** Redis if it is there, memory if it is not — a single instance is still safe. */
function claimRun(fastify: FastifyInstance): Promise<boolean> {
  const redis = (fastify as unknown as { redis?: RedisLike }).redis;
  if (!redis) return Promise.resolve(true);
  return redis.set(LOCK_KEY, '1', 'EX', LOCK_SECONDS, 'NX').then((result) => result === 'OK');
}

async function retentionSchedulerPlugin(fastify: FastifyInstance): Promise<void> {
  /** Partitions are made ahead of the data, whether or not anything is pruned. */
  const ensure = async () => {
    try {
      const created = await ensurePartitions(fastify.prisma);
      if (created.length > 0) fastify.log.info({ created }, 'Created table partitions');
    } catch (error) {
      fastify.log.error({ err: error }, 'Creating table partitions failed');
    }
  };

  const tick = async () => {
    await ensure();
    try {
      if (!isPruningEnabled()) return;
      if (!(await claimRun(fastify))) return;

      const results = await prune(fastify);
      const deleted = results.reduce((total, row) => total + row.deleted, 0);

      // Silent when there was nothing to do: a daily line saying "0" trains
      // people to stop reading it, and this is the log that matters on the day
      // it says something else.
      if (deleted > 0) {
        fastify.log.info({ results, deleted }, 'Retention pruned expired rows');
      }
    } catch (error) {
      // A failing tick must never take the process down with it.
      fastify.log.error({ err: error }, 'Retention tick failed');
    }
  };

  if (!isPruningEnabled()) {
    fastify.log.warn(
      'Retention rules are defined but RETENTION_ENABLED is not set: nothing will be deleted'
    );
  }

  const timer = setInterval(tick, TICK_MS);
  // The process should be free to exit for a job that can wait a day.
  timer.unref();

  fastify.addHook('onReady', ensure);
  fastify.addHook('onClose', async () => clearInterval(timer));
  fastify.decorate('runRetention', tick);
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Exposed for the admin route that prunes on demand, and for tests. */
    runRetention: () => Promise<void>;
  }
}

export default fp(retentionSchedulerPlugin, {
  name: 'retention-scheduler',
  dependencies: ['prisma'],
});
