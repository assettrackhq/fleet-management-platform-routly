import { AsyncLocalStorage } from 'node:async_hooks';
import type { FastifyInstance } from 'fastify';
import type Redis from 'ioredis';
import { createActiveDriverOps } from './activeDrivers.js';
import { createHydrator } from './stateHydration.js';
import { stateKey } from './stateKeys.js';
import { getAllStates } from './stateScan.js';
import type { DurableState, DurableStates, StateManager } from './types.js';

export function createStateManager(redis: Redis, logger: FastifyInstance['log']): StateManager {
  let durable: DurableStates | null = null;
  const collecting = new AsyncLocalStorage<Map<string, DurableState>>();
  const ensureHydrated = createHydrator(redis, logger, () => durable);

  const remember = (rows: DurableState[]) => {
    const buffer = collecting.getStore();
    if (buffer) {
      for (const row of rows) buffer.set(`${row.calculatorName}\u0000${row.deviceKey}`, row);
      return Promise.resolve();
    }
    return persist(rows);
  };

  const persist = async (rows: DurableState[]) => {
    if (!durable || rows.length === 0) return;
    try {
      await durable.save(rows);
    } catch (error) {
      // Redis has the state, so ingest goes on; only a Redis loss before the
      // next write would now cost these intervals.
      logger.warn({ err: error }, 'Failed to persist calculator state');
    }
  };

  return {
    ...createActiveDriverOps(redis, logger),

    attachDurable(store: DurableStates): void {
      durable = store;
    },

    async batchDurableWrites<T>(fn: () => Promise<T>): Promise<T> {
      const buffer = new Map<string, DurableState>();
      try {
        return await collecting.run(buffer, fn);
      } finally {
        await persist([...buffer.values()]);
      }
    },

    async getState<T>(calculatorName: string, deviceKey: number | string): Promise<T | null> {
      const key = `state:${calculatorName}:${deviceKey}`;
      const data = await redis.get(key);
      if (!data) return null;
      try {
        return JSON.parse(data) as T;
      } catch (error) {
        logger.warn({ key, error }, 'Failed to parse state JSON, returning null');
        return null;
      }
    },

    async setState<T>(
      calculatorName: string,
      deviceKey: number | string,
      state: T,
      ttlSeconds?: number
    ): Promise<void> {
      const key = `state:${calculatorName}:${deviceKey}`;
      const json = JSON.stringify(state);

      if (ttlSeconds) {
        await redis.setex(key, ttlSeconds, json);
      } else {
        await redis.set(key, json);
      }
    },

    async deleteState(calculatorName: string, deviceKey: number | string): Promise<void> {
      const key = `state:${calculatorName}:${deviceKey}`;
      await redis.del(key);
      try {
        await durable?.remove(calculatorName, String(deviceKey));
      } catch (error) {
        logger.warn({ err: error }, 'Failed to remove calculator state from the durable store');
      }
    },

    async getStatesBatch<T>(
      calculatorNames: string[],
      deviceKeys: (number | string)[]
    ): Promise<Map<string, Map<string, T>>> {
      if (deviceKeys.length === 0 || calculatorNames.length === 0) {
        return new Map();
      }
      await ensureHydrated();

      const keys: string[] = [];
      const keyMap: Array<{ deviceKey: string; calculator: string }> = [];

      for (const deviceKey of deviceKeys) {
        for (const calculator of calculatorNames) {
          keys.push(`state:${calculator}:${deviceKey}`);
          keyMap.push({ deviceKey: String(deviceKey), calculator });
        }
      }

      const values = await redis.mget(...keys);
      const result = new Map<string, Map<string, T>>();

      for (let i = 0; i < keys.length; i++) {
        const { deviceKey, calculator } = keyMap[i];
        const data = values[i];
        if (!result.has(deviceKey)) {
          result.set(deviceKey, new Map());
        }
        if (data) {
          try {
            result.get(deviceKey)!.set(calculator, JSON.parse(data) as T);
          } catch (error) {
            logger.warn({ key: keys[i], error }, 'Failed to parse state JSON in batch, skipping');
          }
        }
      }

      return result;
    },

    async setStatesBatch<T>(
      updates: Array<{
        calculatorName: string;
        deviceKey: number | string;
        state: T;
        ttlSeconds?: number;
      }>
    ): Promise<void> {
      if (updates.length === 0) return;

      const pipeline = redis.pipeline();
      for (const { calculatorName, deviceKey, state, ttlSeconds } of updates) {
        const key = stateKey(calculatorName, deviceKey);
        const json = JSON.stringify(state);
        if (ttlSeconds) {
          pipeline.setex(key, ttlSeconds, json);
        } else {
          pipeline.set(key, json);
        }
      }
      await pipeline.exec();
      await remember(
        updates.map(({ calculatorName, deviceKey, state, ttlSeconds }) => ({
          calculatorName,
          deviceKey: String(deviceKey),
          state,
          expiresAt: ttlSeconds ? new Date(Date.now() + ttlSeconds * 1000) : null,
        }))
      );
    },

    getAllStates: <T>(calculatorName: string, limit: number = 1000) =>
      getAllStates<T>(redis, logger, calculatorName, limit),
  };
}
