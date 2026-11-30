import type Redis from 'ioredis';

const LEADER_LOCK_KEY = 'geocoding:leader';
const TRIP_LOCK_PREFIX = 'geocoding:trip:';
const TRIP_LOCK_TTL_SECONDS = 120;

/**
 * Distributed locking for geocoding service.
 * Ensures only one instance processes at a time (leader election)
 * and prevents duplicate processing of the same trip.
 */
export class GeocodingLocks {
  constructor(
    private readonly redis: Redis | undefined,
    private readonly instanceId: string
  ) {}

  /**
   * Try to acquire leader lock for processing queue.
   * Only one instance should process at a time.
   */
  async tryAcquireLeader(ttlMs: number): Promise<boolean> {
    if (!this.redis) return true;

    const effectiveTtl = Math.max(1000, ttlMs);
    const acquired = await this.redis.set(
      LEADER_LOCK_KEY,
      this.instanceId,
      'PX',
      effectiveTtl,
      'NX'
    );
    return acquired === 'OK';
  }

  /**
   * Release leader lock after processing.
   * Only releases if we still own the lock (prevents race condition).
   */
  async releaseLeader(): Promise<void> {
    await this.release(LEADER_LOCK_KEY);
  }

  /**
   * Try to acquire lock for a specific trip.
   * Prevents multiple instances from geocoding the same trip.
   */
  async tryAcquireTrip(tripId: string): Promise<boolean> {
    if (!this.redis) return true;

    const key = `${TRIP_LOCK_PREFIX}${tripId}`;
    const acquired = await this.redis.set(key, this.instanceId, 'EX', TRIP_LOCK_TTL_SECONDS, 'NX');
    return acquired === 'OK';
  }

  /**
   * Release trip lock after processing.
   * Only releases if we still own the lock (prevents race condition).
   */
  async releaseTrip(tripId: string): Promise<void> {
    await this.release(`${TRIP_LOCK_PREFIX}${tripId}`);
  }

  /**
   * Give a lock back, if it is still ours, and never fail doing it.
   *
   * Every lock here carries a TTL, so the worst a failed release costs is one
   * poll interval of waiting. The alternative cost is real: this runs in a
   * `finally`, from a promise nothing awaits, and on shutdown it runs just as
   * the Redis connection closes — so a throw here became an unhandled rejection
   * and took the whole process down with a non-zero exit on every stop that
   * caught the worker mid-run.
   *
   * The ownership check stays: releasing a lock someone else now holds would
   * let two instances geocode the same trip.
   */
  private async release(key: string): Promise<void> {
    if (!this.redis) return;

    try {
      const currentOwner = await this.redis.get(key);
      if (currentOwner === this.instanceId) {
        await this.redis.del(key);
      }
    } catch {
      // Unreachable Redis: the TTL expires the lock on its own.
    }
  }
}
