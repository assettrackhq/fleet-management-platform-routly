import type { FastifyInstance } from 'fastify';
import type Redis from 'ioredis';
import { describe, expect, it, vi } from 'vitest';
import { createCache } from '../redis/cache.js';

/**
 * A reload that straddles a delete. Another process reads the database just
 * before a write commits and finishes after the writer has dropped the key;
 * stored, its snapshot would be served until the key expired.
 */

function memoryRedis() {
  const store = new Map<string, string>();
  const redis = {
    get: async (key: string) => store.get(key) ?? null,
    setex: async (key: string, _ttl: number, value: string) => {
      store.set(key, value);
      return 'OK';
    },
    pipeline() {
      const ops: Array<() => void> = [];
      const pipe = {
        del(key: string) {
          ops.push(() => store.delete(key));
          return pipe;
        },
        setex(key: string, _ttl: number, value: string) {
          ops.push(() => store.set(key, value));
          return pipe;
        },
        exec: async () => ops.map((op) => [null, op()]),
      };
      return pipe;
    },
  } as unknown as Redis;
  const logger = { warn: vi.fn() } as unknown as FastifyInstance['log'];
  return { cache: createCache(redis, logger), store };
}

describe('cache generations', () => {
  it('does not store a value loaded across a delete', async () => {
    const { cache, store } = memoryRedis();
    let release: (value: string) => void = () => {};
    let started: () => void = () => {};
    const factoryStarted = new Promise<void>((r) => (started = r));
    const loading = cache.getOrSet(
      'index',
      () => {
        started();
        return new Promise<string>((r) => (release = r));
      },
      60
    );
    await factoryStarted;
    await cache.delete('index');
    release('before the write');

    expect(await loading).toBe('before the write');
    expect(store.has('cache:index')).toBe(false);
    expect(await cache.getOrSet('index', async () => 'after the write', 60)).toBe(
      'after the write'
    );
    expect(store.get('cache:index')).toBe(JSON.stringify('after the write'));
  });

  it('stores a value when nothing was deleted meanwhile', async () => {
    const { cache, store } = memoryRedis();
    await cache.getOrSet('index', async () => 1, 60);
    expect(store.get('cache:index')).toBe('1');
  });
});
