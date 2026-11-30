import Fastify, { type FastifyInstance } from 'fastify';
import Redis from 'ioredis';
import { afterEach, describe, expect, it } from 'vitest';
import errorHandler from '../errorHandler.js';
import { parseWindow } from '../rateLimit.headers.js';
import rateLimitPlugin from '../rateLimit.js';
import { createRateLimitStore } from '../rateLimit.store.js';

/**
 * What a throttled client is told, and where the counters live.
 *
 * An agent paces itself from the headers rather than by hitting the wall, so
 * every limited response carries the IETF `RateLimit-Policy` / `RateLimit`
 * pair as well as the `x-ratelimit-*` set existing clients read; the 429 is a
 * problem document with `Retry-After`.
 */

let app: FastifyInstance | null = null;

afterEach(async () => {
  await app?.close();
  app = null;
});

async function limitedApp(redis?: unknown) {
  app = Fastify();
  await app.register(errorHandler);
  // inject() arrives from 127.0.0.1, which the default allow-list exempts.
  await app.register(rateLimitPlugin, { globalMax: 2, timeWindow: '1 minute', allowList: [] });
  if (redis) app.decorate('redis', redis as Redis);
  app.get('/v1/things', async () => ({ ok: true }));
  return app;
}

const get = (server: FastifyInstance, key = 'rk_alpha') =>
  server.inject({ method: 'GET', url: '/v1/things', headers: { 'x-api-key': key } });

describe('rate limit headers', () => {
  it('announces the policy and what is left of it', async () => {
    const server = await limitedApp();
    const response = await get(server);

    expect(response.headers['x-ratelimit-limit']).toBe('2');
    expect(response.headers['ratelimit-policy']).toBe('"api";q=2;w=60');
    expect(response.headers.ratelimit).toMatch(/^"api";r=1;t=\d+$/);
  });

  it('answers the request over the limit with a 429 problem and Retry-After', async () => {
    const server = await limitedApp();
    await get(server);
    await get(server);
    const response = await get(server);

    expect(response.statusCode).toBe(429);
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
    expect(response.headers.ratelimit).toMatch(/^"api";r=0;t=\d+$/);
    expect(response.json()).toMatchObject({ status: 429, errorCode: 'RATE_LIMIT_EXCEEDED' });
  });

  it('counts each API key on its own', async () => {
    const server = await limitedApp();
    await get(server, 'rk_alpha');
    await get(server, 'rk_alpha');

    expect((await get(server, 'rk_beta')).statusCode).toBe(200);
  });
});

describe('rate limit store', () => {
  it('counts in memory while Redis is not connected', async () => {
    const offline = { status: 'reconnecting', eval: () => Promise.reject(new Error('offline')) };
    const server = await limitedApp(offline);
    await get(server);
    await get(server);

    expect((await get(server)).statusCode).toBe(429);
  });

  it('falls back to memory when a Redis call fails, without failing the request', async () => {
    const failing = { status: 'ready', eval: () => Promise.reject(new Error('READONLY')) };
    const server = await limitedApp(failing);

    expect((await get(server)).statusCode).toBe(200);
  });

  it('reads the window from the env spellings', () => {
    expect(parseWindow('1 minute')).toBe(60_000);
    expect(parseWindow('30s')).toBe(30_000);
    expect(parseWindow('500ms')).toBe(500);
    expect(parseWindow('2 hours')).toBe(7_200_000);
    expect(parseWindow('60000')).toBe(60_000);
    expect(parseWindow('soon')).toBeUndefined();
  });
});

/**
 * Against a real Redis when one is offered (`RATE_LIMIT_REDIS_PORT`), so the
 * Lua is exercised and not just the fallbacks around it.
 */
describe.runIf(process.env.RATE_LIMIT_REDIS_PORT)('rate limit store on Redis', () => {
  it('shares one counter between two stores, as two instances would', async () => {
    const redis = new Redis({
      port: Number(process.env.RATE_LIMIT_REDIS_PORT),
      keyPrefix: `test:${Date.now()}:`,
    });
    await redis.ping();
    const Store = createRateLimitStore(() => redis, Fastify().log);
    const [one, two] = [new Store({}), new Store({})];
    const incr = (store: InstanceType<typeof Store>) =>
      new Promise<{ current: number; ttl: number }>((resolve, reject) =>
        store.incr(
          'k',
          (error, result) => (error || !result ? reject(error) : resolve(result)),
          60_000,
          10
        )
      );

    expect((await incr(one)).current).toBe(1);
    const second = await incr(two);
    expect(second.current).toBe(2);
    expect(second.ttl).toBeGreaterThan(59_000);
    await redis.quit();
  });
});
