import type {
  FastifyRateLimitOptions,
  FastifyRateLimitStore,
  FastifyRateLimitStoreCtor,
} from '@fastify/rate-limit';
import type { FastifyBaseLogger } from 'fastify';
import type Redis from 'ioredis';

/**
 * Where the rate-limit counters live: Redis, so a limit holds across every
 * instance and survives a restart — with memory behind it.
 *
 * The limiter's in-memory store counted per process, so two instances doubled
 * every budget and a deploy reset them all. `@fastify/rate-limit` can talk to
 * Redis itself, but it wants the client at registration, and the limiter is
 * registered before the redis plugin so that it covers the routes the plugins
 * in between mount. This store looks the client up per request instead.
 *
 * // note: when Redis is down (or is the in-memory client used under test) the
 * counters fall back to this process's memory. That is a per-instance limit,
 * looser by the instance count, which beats refusing traffic or not limiting
 * at all. A counter taken in memory is not carried back to Redis on recovery.
 */

/** INCR, start the window on the first hit, report the count and what is left of it. */
const INCR_WINDOW = `
local current = redis.call('INCR', KEYS[1])
local ttl = redis.call('PTTL', KEYS[1])
if current == 1 or ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {current, ttl}
`;

interface Counter {
  current: number;
  ttl: number;
}

/** Bounded so a flood of fresh keys cannot grow the process without end. */
const MAX_LOCAL_KEYS = 10_000;
const WARN_EVERY_MS = 60_000;

/** Fixed windows in memory, the same arithmetic as the Lua above. */
class LocalCounter {
  private readonly windows = new Map<string, { count: number; resetAt: number }>();

  incr(key: string, timeWindow: number): Counter {
    const now = Date.now();
    let entry = this.windows.get(key);
    if (!entry || entry.resetAt <= now) {
      if (this.windows.size >= MAX_LOCAL_KEYS) this.prune(now);
      entry = { count: 0, resetAt: now + timeWindow };
      this.windows.set(key, entry);
    }
    entry.count += 1;
    return { current: entry.count, ttl: entry.resetAt - now };
  }

  private prune(now: number): void {
    for (const [key, entry] of this.windows) {
      if (entry.resetAt <= now) this.windows.delete(key);
    }
    if (this.windows.size >= MAX_LOCAL_KEYS) this.windows.clear();
  }
}

/** A connected ioredis that can run scripts; the test double cannot. */
function usable(redis: Redis | undefined): redis is Redis {
  return !!redis && typeof redis.eval === 'function' && redis.status === 'ready';
}

export function createRateLimitStore(
  getRedis: () => Redis | undefined,
  log: FastifyBaseLogger
): FastifyRateLimitStoreCtor {
  const local = new LocalCounter();
  let lastWarning = 0;

  const fallBack = (error: unknown) => {
    const now = Date.now();
    if (now - lastWarning < WARN_EVERY_MS) return;
    lastWarning = now;
    log.warn({ err: error }, 'Rate limit store unavailable: counting in memory');
  };

  class SharedRateLimitStore implements FastifyRateLimitStore {
    constructor(
      _options: FastifyRateLimitOptions,
      private readonly prefix = 'ratelimit:'
    ) {}

    incr(
      key: string,
      callback: (error: Error | null, result?: Counter) => void,
      timeWindow: number
    ): void {
      const fullKey = this.prefix + key;
      const redis = getRedis();
      if (!usable(redis)) {
        callback(null, local.incr(fullKey, timeWindow));
        return;
      }
      redis.eval(INCR_WINDOW, 1, fullKey, timeWindow).then(
        (result) => {
          const [current, ttl] = result as [number, number];
          callback(null, { current, ttl });
        },
        (error: unknown) => {
          fallBack(error);
          callback(null, local.incr(fullKey, timeWindow));
        }
      );
    }

    /** A route with its own `config.rateLimit` counts in a bucket of its own. */
    child(routeOptions: Parameters<FastifyRateLimitStore['child']>[0]): FastifyRateLimitStore {
      const info = (routeOptions as unknown as { routeInfo?: { method?: unknown; url?: string } })
        .routeInfo;
      return new SharedRateLimitStore(
        routeOptions as FastifyRateLimitOptions,
        `${this.prefix}${String(info?.method ?? '')}${info?.url ?? ''}-`
      );
    }
  }

  return SharedRateLimitStore;
}
