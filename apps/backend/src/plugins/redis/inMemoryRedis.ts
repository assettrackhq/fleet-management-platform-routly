import { EventEmitter } from 'node:events';
import type Redis from 'ioredis';

type Entry = { value: string; expiresAt: number | null };
type SetOption = string | number;

function patternToRegExp(pattern: string): RegExp {
  const escaped = pattern
    .split('*')
    .map((segment) => segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${escaped}$`);
}

interface SetFlags {
  expiresAt: number | null;
  onlyIfAbsent: boolean;
  onlyIfPresent: boolean;
}

/** Reads the trailing SET arguments the backend uses: EX, PX, NX and XX, in any order. */
function parseSetOptions(options: SetOption[]): SetFlags {
  const flags: SetFlags = { expiresAt: null, onlyIfAbsent: false, onlyIfPresent: false };
  for (let i = 0; i < options.length; i += 1) {
    const option = String(options[i]).toUpperCase();
    if (option === 'NX') flags.onlyIfAbsent = true;
    else if (option === 'XX') flags.onlyIfPresent = true;
    else if (option === 'EX' || option === 'PX') {
      const amount = Number(options[i + 1]);
      if (!Number.isInteger(amount) || amount <= 0) {
        throw new Error('ERR invalid expire time in set');
      }
      flags.expiresAt = Date.now() + (option === 'EX' ? amount * 1000 : amount);
      i += 1;
    } else {
      throw new Error(`ERR in-memory Redis does not support SET option ${option}`);
    }
  }
  if (flags.onlyIfAbsent && flags.onlyIfPresent) throw new Error('ERR syntax error');
  return flags;
}

/**
 * The Redis used when `NODE_ENV=test` and `REDIS_MOCK` is not `false`.
 *
 * It honours SET's NX, XX, EX and PX, and every read path treats an expired key
 * as absent, so a test that depends on a lock being busy or a key expiring
 * exercises the same contention and expiry the real server would (#221).
 */
export function createInMemoryRedisMock(): Redis {
  const store = new Map<string, Entry>();

  const getEntry = (key: string) => {
    const entry = store.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      store.delete(key);
      return null;
    }
    return entry;
  };

  const redisMock = {
    /**
     * Real ioredis carries its config here, and `cache.invalidatePattern` reads
     * `options.keyPrefix` off it to build the SCAN pattern. Empty rather than
     * `'routly:'` because this store applies no prefix anywhere; the prefixing
     * the real client performs is covered by the stub in
     * `plugins/__tests__/cacheInvalidation.test.ts`.
     */
    options: { keyPrefix: '' },
    on: () => redisMock as unknown as Redis,
    ping: async () => 'PONG',
    quit: async () => 'OK',
    get: async (key: string) => getEntry(key)?.value ?? null,
    set: async (key: string, value: string, ...options: SetOption[]) => {
      const { expiresAt, onlyIfAbsent, onlyIfPresent } = parseSetOptions(options);
      const exists = getEntry(key) !== null;
      if ((onlyIfAbsent && exists) || (onlyIfPresent && !exists)) return null;
      store.set(key, { value, expiresAt });
      return 'OK';
    },
    setex: async (key: string, ttlSeconds: number, value: string) => {
      store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
      return 'OK';
    },
    del: async (...keys: string[]) => {
      let deleted = 0;
      for (const key of keys) {
        if (getEntry(key) !== null && store.delete(key)) {
          deleted += 1;
        }
      }
      return deleted;
    },
    mget: async (...keys: string[]) => keys.map((key) => getEntry(key)?.value ?? null),
    pipeline: () => {
      const operations: Array<() => Promise<unknown>> = [];
      const pipeline = {
        set(key: string, value: string, ...options: SetOption[]) {
          operations.push(() => redisMock.set(key, value, ...options));
          return pipeline;
        },
        setex(key: string, ttlSeconds: number, value: string) {
          operations.push(() => redisMock.setex(key, ttlSeconds, value));
          return pipeline;
        },
        del(...keys: string[]) {
          operations.push(() => redisMock.del(...keys));
          return pipeline;
        },
        async exec() {
          const results: Array<[Error | null, unknown]> = [];
          for (const operation of operations) {
            try {
              const value = await operation();
              results.push([null, value]);
            } catch (error) {
              results.push([error as Error, null]);
            }
          }
          return results;
        },
      };
      return pipeline as unknown as ReturnType<Redis['pipeline']>;
    },
    scanStream: (options: { match?: string; count?: number }) => {
      const stream = new EventEmitter() as EventEmitter & {
        destroyed: boolean;
        destroy: () => void;
      };
      stream.destroyed = false;
      stream.destroy = () => {
        stream.destroyed = true;
        stream.emit('close');
      };

      queueMicrotask(() => {
        if (stream.destroyed) return;

        const matchPattern = options.match ? patternToRegExp(options.match) : null;
        const batchSize = options.count ?? 100;
        const keys = Array.from(store.keys()).filter((key) => {
          const hasValue = getEntry(key) !== null;
          return hasValue && (!matchPattern || matchPattern.test(key));
        });

        for (let i = 0; i < keys.length; i += batchSize) {
          if (stream.destroyed) return;
          stream.emit('data', keys.slice(i, i + batchSize));
        }

        if (!stream.destroyed) {
          stream.emit('end');
        }
      });

      return stream as unknown as ReturnType<Redis['scanStream']>;
    },
  };

  return redisMock as unknown as Redis;
}
