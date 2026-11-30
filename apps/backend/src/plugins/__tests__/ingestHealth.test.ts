import Fastify, { type FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ingestHealthPlugin from '../ingestHealth.js';

/**
 * The alert for telemetry that stops arriving while every health check stays
 * green — a deleted DNS record is enough to cause it. These cases
 * pin the three states apart, because getting `unknown` wrong in either
 * direction is what makes an alert useless: too eager and a fresh deployment
 * pages someone, too lax and a fleet that never reported at all looks fine.
 */

/**
 * ingestHealth declares `dependencies: ['redis']`, so a bare decorator is not
 * enough — Fastify wants a plugin registered under that name.
 */
function redisStub(impl: Record<string, unknown>) {
  return fp(
    async (fastify: FastifyInstance) => {
      fastify.decorate('redis', impl as never);
    },
    { name: 'redis' }
  );
}

async function buildFastify(staleAfterSeconds: number, store = new Map<string, string>()) {
  const fastify = Fastify({ logger: false });
  await fastify.register(
    redisStub({
      setex: async (key: string, _ttl: number, value: string) => {
        store.set(key, value);
        return 'OK';
      },
      get: async (key: string) => store.get(key) ?? null,
    })
  );
  await fastify.register(ingestHealthPlugin, { staleAfterSeconds });
  return { fastify, store };
}

describe('ingest health', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-08-23T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reports ok right after a batch is stored', async () => {
    const { fastify } = await buildFastify(900);

    await fastify.ingestHealth.record(9);
    const status = await fastify.ingestHealth.status();

    expect(status.state).toBe('ok');
    expect(status.secondsSinceLastMessage).toBe(0);
    expect(status.storedSinceStart).toBe(9);
  });

  it('goes stale once nothing has been stored for longer than the threshold', async () => {
    const { fastify } = await buildFastify(900);

    await fastify.ingestHealth.record(9);
    vi.advanceTimersByTime(901_000);

    const status = await fastify.ingestHealth.status();
    expect(status.state).toBe('stale');
    expect(status.secondsSinceLastMessage).toBe(901);
  });

  it('does not treat a webhook that stored nothing as a heartbeat', async () => {
    const { fastify } = await buildFastify(900);

    await fastify.ingestHealth.record(0);

    const status = await fastify.ingestHealth.status();
    expect(status.state).toBe('unknown');
    expect(status.lastMessageAt).toBeNull();
  });

  it('holds at unknown inside the grace period on a fresh deployment', async () => {
    const { fastify } = await buildFastify(900);

    vi.advanceTimersByTime(600_000);

    expect((await fastify.ingestHealth.status()).state).toBe('unknown');
  });

  it('goes stale when nothing ever arrives and the grace period passes', async () => {
    const { fastify } = await buildFastify(900);

    vi.advanceTimersByTime(901_000);

    // An onboarding where no device was ever wired up must not read as healthy.
    expect((await fastify.ingestHealth.status()).state).toBe('stale');
  });

  it('recovers the last timestamp from Redis across a restart', async () => {
    const store = new Map<string, string>();

    const first = await buildFastify(900, store);
    await first.fastify.ingestHealth.record(5);

    vi.advanceTimersByTime(60_000);

    // A restarted process has no in-memory timestamp; without the Redis read it
    // would look freshly booted and stay "unknown" through a real outage.
    const second = await buildFastify(900, store);

    const status = await second.fastify.ingestHealth.status();
    expect(status.state).toBe('ok');
    expect(status.secondsSinceLastMessage).toBe(60);
  });

  it('throttles Redis writes without losing freshness in memory', async () => {
    const writes: string[] = [];
    const fastify = Fastify({ logger: false });
    await fastify.register(
      redisStub({
        setex: async (_k: string, _t: number, v: string) => {
          writes.push(v);
          return 'OK';
        },
        get: async () => null,
      })
    );
    await fastify.register(ingestHealthPlugin, { staleAfterSeconds: 900 });

    await fastify.ingestHealth.record(1);
    await fastify.ingestHealth.record(1);
    await fastify.ingestHealth.record(1);

    expect(writes).toHaveLength(1);
    expect((await fastify.ingestHealth.status()).state).toBe('ok');
  });
});
