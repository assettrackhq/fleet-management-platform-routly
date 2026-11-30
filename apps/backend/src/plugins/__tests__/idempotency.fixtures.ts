import Fastify, { type FastifyInstance } from 'fastify';
import type Redis from 'ioredis';
import { assertCommandScopes } from '../../lib/rbac/apiScopes.js';
import { createRedisIdempotencyStore } from '../../services/idempotency/store.js';
import errorHandler from '../errorHandler.js';
import idempotency from '../idempotency.js';

/**
 * A retried POST with the same `Idempotency-Key` gets the first answer back
 * instead of doing the work twice — the property that makes it safe for an
 * agent to retry "stop this vehicle" after a timeout.
 */

/** Just enough Redis, honouring `NX` and `EX` the way the real one does. */
function fakeRedis() {
  const values = new Map<string, { value: string; until: number }>();
  const live = (key: string) => {
    const entry = values.get(key);
    if (entry && entry.until <= Date.now()) values.delete(key);
    return values.get(key);
  };
  const redis = {
    values,
    async get(key: string) {
      return live(key)?.value ?? null;
    },
    async set(key: string, value: string, _ex: 'EX', seconds: number, nx?: 'NX') {
      if (nx && live(key)) return null;
      values.set(key, { value, until: Date.now() + seconds * 1000 });
      return 'OK';
    },
    async del(key: string) {
      return values.delete(key) ? 1 : 0;
    },
  };
  return redis;
}

let current: FastifyInstance | null = null;

export async function closeHarness() {
  await current?.close();
  current = null;
}

export async function harness(
  store = createRedisIdempotencyStore(fakeRedis() as unknown as Redis)
) {
  const app = Fastify();
  const calls = { count: 0 };
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });

  await app.register(errorHandler);
  // Stands in for plugins/auth.ts: who is calling, decided in onRequest.
  app.addHook('onRequest', async (request) => {
    request.organizationId = 'org-1';
    request.userId = String(request.headers['x-user'] ?? 'alice');
    if (request.headers['x-api-key-id']) {
      request.apiKeyId = String(request.headers['x-api-key-id']);
      request.scopes = ['write', 'commands:control'];
    }
  });
  await app.register(idempotency, { store });

  app.post('/v1/things', async (request, reply) => {
    calls.count += 1;
    return reply.code(201).header('location', `/v1/things/${calls.count}`).send({
      n: calls.count,
      body: request.body,
    });
  });
  app.post('/v1/slow', async () => {
    calls.count += 1;
    await gate;
    return { done: true };
  });
  app.post('/v1/broken', async () => {
    calls.count += 1;
    throw new Error('database went away');
  });
  app.post('/v1/busy', async (_request, reply) => {
    calls.count += 1;
    // Refused the first time, as a rate limit or a lock would be.
    return calls.count === 1
      ? reply.code(429).send({ status: 429 })
      : reply.code(201).send({ n: calls.count });
  });
  app.post('/v1/command', async (request) => {
    assertCommandScopes(request, (request.body as { type: string }).type);
    calls.count += 1;
    return { sent: true };
  });
  app.post('/v1/big', async () => {
    calls.count += 1;
    return { blob: 'x'.repeat(1024 * 1024 + 10) };
  });

  current = app;
  return { app, calls, release };
}

export const post = (app: FastifyInstance, url: string, payload: unknown, headers = {}) =>
  app.inject({ method: 'POST', url, payload: payload as object, headers });
