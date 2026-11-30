import type Redis from 'ioredis';

/**
 * Where an `Idempotency-Key` remembers the request it was first used for.
 *
 * One Redis string per key, holding JSON. While the first request is being
 * handled the value says so (`pending`); once it has answered, the value is the
 * answer (`done`), and every retry with the same key gets that answer back
 * instead of doing the work again.
 */

/** Held while the first request runs. `token` tells our lock from a later one. */
interface PendingRecord {
  state: 'pending';
  fingerprint: string;
  token: string;
}

/** The first request's answer, ready to be replayed. */
export interface DoneRecord {
  state: 'done';
  fingerprint: string;
  status: number;
  headers: Record<string, string>;
  body: string;
  encoding: 'utf8' | 'base64';
}

type IdempotencyRecord = PendingRecord | DoneRecord;

export interface IdempotencyStore {
  /**
   * Take the key for a new request. `null` means it is ours; otherwise the
   * record somebody else left there comes back for the caller to judge.
   */
  acquire(
    key: string,
    record: PendingRecord,
    ttlSeconds: number
  ): Promise<IdempotencyRecord | null>;
  complete(key: string, record: DoneRecord, ttlSeconds: number): Promise<void>;
  /** Give the key back so a retry can run, if we still hold it. */
  release(key: string, token: string): Promise<void>;
}

function parse(raw: string | null): IdempotencyRecord | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as IdempotencyRecord;
    return value.state === 'pending' || value.state === 'done' ? value : null;
  } catch {
    return null;
  }
}

/**
 * The store over the app's ioredis client (`routly:` prefix applied by it).
 *
 * `acquire` reads before it writes. `SET … NX` alone is the whole lock against
 * real Redis, but the in-memory client used under `NODE_ENV=test` ignores `NX`
 * and would let a retry overwrite a finished answer; reading first keeps
 * replays correct there too, and costs one round trip on a request that carries
 * the header at all.
 *
 * // note: `release` is get-compare-delete, not atomic. The gap only matters if
 * our pending lock expired mid-request and another request took the key in
 * between — a request running past PENDING_TTL. A Lua compare-and-delete is
 * the upgrade if that ever shows up.
 */
export function createRedisIdempotencyStore(redis: Redis): IdempotencyStore {
  return {
    async acquire(key, record, ttlSeconds) {
      const existing = parse(await redis.get(key));
      if (existing) return existing;

      const taken = await redis.set(key, JSON.stringify(record), 'EX', ttlSeconds, 'NX');
      if (taken === 'OK') return null;
      // Lost the race to a request that arrived a moment ago: judge theirs.
      return parse(await redis.get(key)) ?? record;
    },

    async complete(key, record, ttlSeconds) {
      await redis.set(key, JSON.stringify(record), 'EX', ttlSeconds);
    },

    async release(key, token) {
      const current = parse(await redis.get(key));
      if (current?.state === 'pending' && current.token === token) {
        await redis.del(key);
      }
    },
  };
}
