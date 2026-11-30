export interface RedisLike {
  set(key: string, value: string, mode: 'EX', seconds: number, flag?: 'NX'): Promise<unknown>;
  get(key: string): Promise<string | null>;
  del(key: string): Promise<unknown>;
  /** Absent on the in-memory test double, which cannot run scripts. */
  eval?(script: string, keys: number, ...args: (string | number)[]): Promise<unknown>;
}

/*
 * Compare-and-set on a job's slot, each one atomic step (#215). As GET then
 * SET, a holder whose lock expired mid-chunk read its own id, a second job
 * claimed the slot in between, and the old holder's SET overwrote the new
 * one's id — or its DEL freed the new one's slot.
 */
const REFRESH_IF_HELD = `if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[2])
end
return false`;
const RELEASE_IF_HELD = `if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0`;

/** Resets the slot's expiry, only while `jobId` still holds it. */
export async function refreshIfHeld(
  redis: RedisLike,
  key: string,
  jobId: string,
  seconds: number
): Promise<void> {
  if (redis.eval) {
    await redis.eval(REFRESH_IF_HELD, 1, key, jobId, seconds);
  } else if ((await redis.get(key)) === jobId) {
    // note: the test double only — one process, no second claimant between the awaits.
    await redis.set(key, jobId, 'EX', seconds);
  }
}

/** Frees the slot, only while `jobId` still holds it. */
export async function releaseIfHeld(redis: RedisLike, key: string, jobId: string): Promise<void> {
  if (redis.eval) {
    await redis.eval(RELEASE_IF_HELD, 1, key, jobId);
  } else if ((await redis.get(key)) === jobId) {
    await redis.del(key);
  }
}
