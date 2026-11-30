import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeFleetStreamBus,
  type FleetUpdate,
  publishFleetUpdates,
  subscribeFleetUpdates,
} from '../bus.js';
import { fastifyWithRedis, pubSubRedis } from './bus.fixtures.js';

beforeEach(async () => {
  await closeFleetStreamBus();
});

afterEach(async () => {
  vi.useRealTimers();
  await closeFleetStreamBus();
});

describe('subscribeFleetUpdates', () => {
  it('shares one Redis subscriber and subscribes each organisation once', async () => {
    const { redis, subscriber, channels } = pubSubRedis();
    const fastify = fastifyWithRedis(redis);

    const stops = await Promise.all([
      subscribeFleetUpdates(fastify, 'org-a', () => undefined),
      subscribeFleetUpdates(fastify, 'org-a', () => undefined),
      subscribeFleetUpdates(fastify, 'org-b', () => undefined),
    ]);

    expect(redis.duplicate).toHaveBeenCalledTimes(1);
    expect(subscriber.subscribe.mock.calls).toEqual([['fleet:org-a'], ['fleet:org-b']]);

    // The channel is held until its organisation's last socket leaves.
    await stops[0]();
    expect(channels).toEqual(new Set(['fleet:org-a', 'fleet:org-b']));
    await stops[1]();
    expect(channels).toEqual(new Set(['fleet:org-b']));
    await stops[2]();
    expect(channels.size).toBe(0);
  });

  it('rejects every waiting socket when SUBSCRIBE fails, and the next socket retries', async () => {
    const { redis, subscriber } = pubSubRedis();
    const fastify = fastifyWithRedis(redis);
    subscriber.subscribe.mockRejectedValueOnce(new Error('NOAUTH'));

    const results = await Promise.allSettled([
      subscribeFleetUpdates(fastify, 'org-a', () => undefined),
      subscribeFleetUpdates(fastify, 'org-a', () => undefined),
    ]);
    expect(results.map((result) => result.status)).toEqual(['rejected', 'rejected']);

    const heard: FleetUpdate[] = [];
    await subscribeFleetUpdates(fastify, 'org-a', (update) => heard.push(update));
    expect(subscriber.subscribe).toHaveBeenCalledTimes(2);
    await publishFleetUpdates(fastify, [{ organizationId: 'org-a', vehicleIds: ['v1'] }]);
    expect(heard).toEqual([{ organizationId: 'org-a', vehicleIds: ['v1'] }]);
  });

  it("hands an organisation's update only to that organisation's handlers", async () => {
    const { redis } = pubSubRedis();
    const fastify = fastifyWithRedis(redis);
    const heardA: FleetUpdate[] = [];
    const heardB: FleetUpdate[] = [];
    await subscribeFleetUpdates(fastify, 'org-a', (update) => heardA.push(update));
    await subscribeFleetUpdates(fastify, 'org-b', (update) => heardB.push(update));

    await publishFleetUpdates(fastify, [{ organizationId: 'org-a', vehicleIds: ['v1'] }]);

    expect(heardA).toEqual([{ organizationId: 'org-a', vehicleIds: ['v1'] }]);
    expect(heardB).toEqual([]);
  });

  it('falls back to the local bus when Redis can neither publish nor subscribe', async () => {
    const fastify = fastifyWithRedis({});
    const received: FleetUpdate[] = [];
    const unsubscribe = await subscribeFleetUpdates(fastify, 'org-a', (update) => {
      received.push(update);
    });

    await publishFleetUpdates(fastify, [{ organizationId: 'org-a', vehicleIds: ['v1'] }]);
    expect(received).toEqual([{ organizationId: 'org-a', vehicleIds: ['v1'] }]);

    await unsubscribe();
    await publishFleetUpdates(fastify, [{ organizationId: 'org-a', vehicleIds: ['v2'] }]);
    expect(received).toHaveLength(1);
  });
});
