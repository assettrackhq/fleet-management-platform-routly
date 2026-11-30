import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  COALESCE_MS,
  canDeliver,
  closeFleetStreamBus,
  type FleetUpdate,
  publishFleetUpdates,
} from '../bus.js';
import { fastifyWithRedis, recordingRedis } from './bus.fixtures.js';

beforeEach(async () => {
  await closeFleetStreamBus();
});

afterEach(async () => {
  vi.useRealTimers();
  await closeFleetStreamBus();
});

describe('canDeliver', () => {
  const update: FleetUpdate = { organizationId: 'org-a', vehicleIds: ['v1', 'v2'] };

  it.each([
    ['its own organisation, unrestricted', 'org-a', null, 'v1', true],
    ['another organisation', 'org-b', null, 'v1', false],
    ['a vehicle outside the announcement', 'org-a', null, 'v9', false],
    ['a vehicle outside the grant set', 'org-a', ['v2'], 'v1', false],
    ['a vehicle inside the grant set', 'org-a', ['v2'], 'v2', true],
    ['anything, with no grants at all', 'org-a', [], 'v1', false],
  ] as const)('%s → %s', (_label, organizationId, grants, vehicleId, expected) => {
    const audience = {
      organizationId,
      accessibleVehicleIds: grants === null ? null : [...grants],
    };
    expect(canDeliver(audience, update, vehicleId)).toBe(expected);
  });
});

describe('publishFleetUpdates', () => {
  it('publishes one message per organisation to its own channel', async () => {
    const { redis, published } = recordingRedis();

    await publishFleetUpdates(fastifyWithRedis(redis), [
      { organizationId: 'org-a', vehicleIds: ['v1', 'v2'] },
      { organizationId: 'org-b', vehicleIds: ['v3'] },
    ]);

    expect(published).toEqual([
      { channel: 'fleet:org-a', update: { organizationId: 'org-a', vehicleIds: ['v1', 'v2'] } },
      { channel: 'fleet:org-b', update: { organizationId: 'org-b', vehicleIds: ['v3'] } },
    ]);
  });

  it('sends a vehicle that moved again inside its window when the window closes', async () => {
    vi.useFakeTimers();
    const { redis, published } = recordingRedis();
    const fastify = fastifyWithRedis(redis);

    await publishFleetUpdates(fastify, [{ organizationId: 'org-a', vehicleIds: ['v1'] }]);
    await vi.advanceTimersByTimeAsync(500);
    // Two more moves inside the window: neither goes out now, one goes later.
    await publishFleetUpdates(fastify, [{ organizationId: 'org-a', vehicleIds: ['v1'] }]);
    await publishFleetUpdates(fastify, [{ organizationId: 'org-a', vehicleIds: ['v1', 'v2'] }]);
    expect(published.map((entry) => entry.update.vehicleIds)).toEqual([['v1'], ['v2']]);

    await vi.advanceTimersByTimeAsync(COALESCE_MS - 500);
    expect(published.map((entry) => entry.update.vehicleIds)).toEqual([['v1'], ['v2'], ['v1']]);

    // Nothing else is owed: the trailing send does not repeat.
    await vi.advanceTimersByTimeAsync(COALESCE_MS * 2);
    expect(published).toHaveLength(3);
  });
});

describe('trailing send order', () => {
  it('flushes a vehicle at its own deadline, not a later one already armed', async () => {
    vi.useFakeTimers({ now: 0 });
    const { redis, published } = recordingRedis();
    const fastify = fastifyWithRedis(redis);
    const sent = () => published.map((entry) => entry.update.vehicleIds.join());

    await publishFleetUpdates(fastify, [{ organizationId: 'org-a', vehicleIds: ['A'] }]);
    await vi.advanceTimersByTimeAsync(1000);
    await publishFleetUpdates(fastify, [{ organizationId: 'org-a', vehicleIds: ['B'] }]);
    await vi.advanceTimersByTimeAsync(100);
    // B moves again: its trailing send is due at 3500.
    await publishFleetUpdates(fastify, [{ organizationId: 'org-a', vehicleIds: ['B'] }]);
    await vi.advanceTimersByTimeAsync(100);
    // A moves again at 1200: due at 2500, before B's.
    await publishFleetUpdates(fastify, [{ organizationId: 'org-a', vehicleIds: ['A'] }]);
    expect(sent()).toEqual(['A', 'B']);

    await vi.advanceTimersByTimeAsync(2500 - 1200);
    expect(sent()).toEqual(['A', 'B', 'A']);
    await vi.advanceTimersByTimeAsync(1000);
    expect(sent()).toEqual(['A', 'B', 'A', 'B']);
  });
});
