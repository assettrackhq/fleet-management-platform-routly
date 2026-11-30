import type { FastifyInstance } from 'fastify';
import type Redis from 'ioredis';
import type { ActiveDriverState, StateManager } from './types.js';

// Active driver per vehicle expires after a week of silence, matching
// calculator state TTL so stale attributions don't linger indefinitely.
const ACTIVE_DRIVER_TTL_SECONDS = 7 * 24 * 60 * 60;
const activeDriverKey = (vehicleId: string): string => `active-driver:${vehicleId}`;

export type ActiveDriverOps = Pick<
  StateManager,
  | 'getActiveDriver'
  | 'setActiveDriver'
  | 'getActiveDriversBatch'
  | 'clearActiveDrivers'
  | 'setActiveDriversBatch'
>;

export function createActiveDriverOps(
  redis: Redis,
  logger: FastifyInstance['log']
): ActiveDriverOps {
  return {
    async getActiveDriver(vehicleId: string): Promise<ActiveDriverState | null> {
      const data = await redis.get(activeDriverKey(vehicleId));
      if (!data) return null;
      try {
        return JSON.parse(data) as ActiveDriverState;
      } catch (error) {
        logger.warn({ vehicleId, error }, 'Failed to parse active driver state, returning null');
        return null;
      }
    },

    async setActiveDriver(
      vehicleId: string,
      state: ActiveDriverState,
      ttlSeconds: number = ACTIVE_DRIVER_TTL_SECONDS
    ): Promise<void> {
      await redis.setex(activeDriverKey(vehicleId), ttlSeconds, JSON.stringify(state));
    },

    async getActiveDriversBatch(vehicleIds: string[]): Promise<Map<string, ActiveDriverState>> {
      const result = new Map<string, ActiveDriverState>();
      if (vehicleIds.length === 0) return result;

      const keys = vehicleIds.map(activeDriverKey);
      const values = await redis.mget(...keys);

      for (let i = 0; i < vehicleIds.length; i++) {
        const data = values[i];
        if (!data) continue;
        try {
          result.set(vehicleIds[i], JSON.parse(data) as ActiveDriverState);
        } catch (error) {
          logger.warn(
            { vehicleId: vehicleIds[i], error },
            'Failed to parse active driver state in batch, skipping'
          );
        }
      }

      return result;
    },

    async clearActiveDrivers(vehicleIds: string[]): Promise<void> {
      if (vehicleIds.length === 0) return;
      await redis.del(...vehicleIds.map(activeDriverKey));
    },

    async setActiveDriversBatch(
      updates: Array<{ vehicleId: string; state: ActiveDriverState; ttlSeconds?: number }>
    ): Promise<void> {
      if (updates.length === 0) return;

      const pipeline = redis.pipeline();
      for (const { vehicleId, state, ttlSeconds } of updates) {
        pipeline.setex(
          activeDriverKey(vehicleId),
          ttlSeconds ?? ACTIVE_DRIVER_TTL_SECONDS,
          JSON.stringify(state)
        );
      }
      await pipeline.exec();
    },
  };
}
