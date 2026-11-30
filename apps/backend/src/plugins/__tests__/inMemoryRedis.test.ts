import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInMemoryRedisMock } from '../redis/inMemoryRedis.js';

/**
 * The test double behind `NODE_ENV=test` must refuse a busy NX lock and forget
 * expired keys, or every contention and expiry test passes vacuously (#221).
 */
describe('in-memory Redis double', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('SET NX on an existing key returns null and leaves the value alone', async () => {
    const redis = createInMemoryRedisMock();
    expect(await redis.set('lock', 'first', 'EX', 300, 'NX')).toBe('OK');

    expect(await redis.set('lock', 'second', 'EX', 300, 'NX')).toBeNull();
    expect(await redis.get('lock')).toBe('first');
  });

  it('SET XX writes only when the key exists', async () => {
    const redis = createInMemoryRedisMock();
    expect(await redis.set('k', 'v', 'XX')).toBeNull();
    expect(await redis.get('k')).toBeNull();

    await redis.set('k', 'v1');
    expect(await redis.set('k', 'v2', 'XX')).toBe('OK');
    expect(await redis.get('k')).toBe('v2');
  });

  it('EX expires the key after its seconds, and GET then returns null', async () => {
    const redis = createInMemoryRedisMock();
    await redis.set('k', 'v', 'EX', 10);

    vi.advanceTimersByTime(9_999);
    expect(await redis.get('k')).toBe('v');
    vi.advanceTimersByTime(1);
    expect(await redis.get('k')).toBeNull();
    expect(await redis.mget('k')).toEqual([null]);
  });

  it('PX expires the key after its milliseconds', async () => {
    const redis = createInMemoryRedisMock();
    await redis.set('k', 'v', 'PX', 250);

    vi.advanceTimersByTime(249);
    expect(await redis.get('k')).toBe('v');
    vi.advanceTimersByTime(1);
    expect(await redis.get('k')).toBeNull();
  });

  it('an expired lock is free again for NX, and XX treats it as missing', async () => {
    const redis = createInMemoryRedisMock();
    await redis.set('lock', 'old', 'PX', 100, 'NX');
    vi.advanceTimersByTime(100);

    expect(await redis.set('lock', 'x', 'XX')).toBeNull();
    expect(await redis.set('lock', 'new', 'PX', 100, 'NX')).toBe('OK');
    expect(await redis.get('lock')).toBe('new');
  });

  it('a plain SET clears an earlier expiry', async () => {
    const redis = createInMemoryRedisMock();
    await redis.set('k', 'v1', 'EX', 1);
    await redis.set('k', 'v2');

    vi.advanceTimersByTime(5_000);
    expect(await redis.get('k')).toBe('v2');
  });

  it('DEL does not count a key that has already expired', async () => {
    const redis = createInMemoryRedisMock();
    await redis.set('gone', 'v', 'EX', 1);
    await redis.set('kept', 'v');
    vi.advanceTimersByTime(1_000);

    expect(await redis.del('gone', 'kept')).toBe(1);
  });

  it('rejects SET options it does not implement instead of ignoring them', async () => {
    const redis = createInMemoryRedisMock();
    await expect(redis.set('k', 'v', 'KEEPTTL')).rejects.toThrow(/KEEPTTL/);
  });
});
