/**
 * The recalculation slot is compare-and-set (#215): a job whose lock expired
 * mid-chunk, after a second job claimed the slot, neither overwrites the new
 * holder's id when it refreshes nor frees its slot when it finishes.
 */

import type { FastifyInstance } from 'fastify';
import Redis from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RecalculationJob } from '../../services/recalculation/RecalculationJob.js';
import type { RecalcModule } from '../../services/recalculation/types.js';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const KEY = 'routly:locktest-recalc:lock:org-1';
const FROM = new Date('2026-01-01T00:00:00Z');
const TO = new Date('2026-01-01T06:00:00Z');

const idle: RecalcModule = {
  key: 'locktest',
  prepare: async () => ({
    leadInMs: 0,
    detect: () => [],
    replace: async () => ({ added: 0, removed: 0 }),
  }),
};

let redis: Redis;

/**
 * The app's Redis, except that right after the next command on the lock
 * key returns, another job claims the slot: the moment a GET-then-SET
 * holder has read its own id and not yet written.
 */
function claimedAfterNextTouch(): Redis {
  let armed = true;
  const touches = (args: unknown[]) => args.includes(KEY);
  return new Proxy(redis, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== 'function' || prop === 'set') return value.bind?.(target) ?? value;
      return async (...args: unknown[]) => {
        const result = await value.apply(target, args);
        if (armed && touches(args)) {
          armed = false;
          await target.set(KEY, 'new-job', 'EX', 300);
        }
        return result;
      };
    },
  });
}

const fastifyWith = (client: Redis) =>
  ({
    redis: client,
    prisma: {
      deviceAssignment: {
        findMany: async () => [
          { vehicleId: 'v-1', beganAt: new Date(0), endedAt: null, device: { ident: 'none' } },
        ],
      },
    },
    telemetry: { getRange: async () => [] },
    log: { error: () => {}, info: () => {}, warn: () => {} },
  }) as unknown as FastifyInstance;

const status = (jobId: string) => ({
  jobId,
  vehicleId: 'v-1',
  from: FROM.toISOString(),
  to: TO.toISOString(),
  state: 'running' as const,
  chunksDone: 0,
  chunksTotal: 1,
  eventsAdded: 0,
  eventsRemoved: 0,
  startedAt: new Date().toISOString(),
});

describeIntegration('Recalculation lock', () => {
  beforeAll(async () => {
    redis = new Redis(process.env.REDIS_URL ?? 'redis://127.0.0.1:6379');
    await redis.ping();
  });

  afterAll(async () => {
    await redis?.del(KEY, 'routly:locktest-recalc:status:org-1');
    await redis?.quit();
  });

  it('an old holder neither overwrites nor frees the slot a newer job holds', async () => {
    await redis.set(KEY, 'old-job', 'EX', 300);
    const job = new RecalculationJob(fastifyWith(claimedAfterNextTouch()), idle);
    const done = await job.run('org-1', status('old-job'));
    expect(done.state).toBe('done');
    expect(await redis.get(KEY)).toBe('new-job');
    expect(await redis.ttl(KEY)).toBeGreaterThan(0);
  });

  it('the holder refreshes its own slot and frees it when done', async () => {
    await redis.set(KEY, 'only-job', 'EX', 10);
    // The slot's TTL when the job writes its final status: after the last
    // chunk's refresh, before the release.
    let ttlWhenDone: number | null = null;
    const watching = new Proxy(redis, {
      get(target, prop, receiver) {
        const value = Reflect.get(target, prop, receiver);
        if (prop !== 'set') return typeof value === 'function' ? value.bind(target) : value;
        return async (...args: unknown[]) => {
          if (String(args[1]).includes('"state":"done"')) ttlWhenDone = await target.ttl(KEY);
          return value.apply(target, args);
        };
      },
    });
    const done = await new RecalculationJob(fastifyWith(watching), idle).run(
      'org-1',
      status('only-job')
    );
    expect(done.state).toBe('done');
    expect(ttlWhenDone).toBeGreaterThan(10);
    expect(await redis.get(KEY)).toBeNull();
  });
});
