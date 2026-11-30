import type Redis from 'ioredis';
import { describe, expect, it, vi } from 'vitest';
import { GeocodingLocks } from '../locks.js';

/**
 * Locks that must not be able to take the server down.
 *
 * They are released in a `finally`, from a promise nothing awaits, at the
 * moment the Redis connection is closing — which is exactly how a graceful
 * shutdown turned into an unhandled rejection and a non-zero exit.
 */

function fakeRedis(overrides: Partial<Record<keyof Redis, unknown>> = {}) {
  return {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue('OK'),
    del: vi.fn().mockResolvedValue(1),
    ...overrides,
  } as unknown as Redis;
}

describe('releasing a lock', () => {
  it('deletes it when we still hold it', async () => {
    const redis = fakeRedis({ get: vi.fn().mockResolvedValue('me') });
    await new GeocodingLocks(redis, 'me').releaseLeader();
    expect(redis.del).toHaveBeenCalledWith('geocoding:leader');
  });

  it('leaves it alone when someone else took it over', async () => {
    // Deleting it would let two instances geocode the same trip at once.
    const redis = fakeRedis({ get: vi.fn().mockResolvedValue('another-instance') });
    await new GeocodingLocks(redis, 'me').releaseTrip('trip-1');
    expect(redis.del).not.toHaveBeenCalled();
  });

  it('survives a connection that closed underneath it', async () => {
    const closed = fakeRedis({
      get: vi.fn().mockRejectedValue(new Error('Connection is closed.')),
    });
    const locks = new GeocodingLocks(closed, 'me');

    await expect(locks.releaseLeader()).resolves.toBeUndefined();
    await expect(locks.releaseTrip('trip-1')).resolves.toBeUndefined();
  });

  it('survives a delete that fails after the ownership check passed', async () => {
    const closed = fakeRedis({
      get: vi.fn().mockResolvedValue('me'),
      del: vi.fn().mockRejectedValue(new Error('Connection is closed.')),
    });
    await expect(new GeocodingLocks(closed, 'me').releaseLeader()).resolves.toBeUndefined();
  });

  it('does nothing at all without Redis', async () => {
    await expect(new GeocodingLocks(undefined, 'me').releaseLeader()).resolves.toBeUndefined();
  });
});

describe('taking a lock', () => {
  it('still reports a failure, because assuming leadership is not best-effort', async () => {
    // Two leaders geocode every trip twice and spend twice the provider's
    // rate limit doing it, so this one has to be heard.
    const closed = fakeRedis({
      set: vi.fn().mockRejectedValue(new Error('Connection is closed.')),
    });
    await expect(new GeocodingLocks(closed, 'me').tryAcquireLeader(5000)).rejects.toThrow(
      'Connection is closed.'
    );
  });
});
