import type Redis from 'ioredis';

/**
 * Active driver currently attributed to a vehicle, identified from telemetry.
 */
export interface ActiveDriverState {
  driverId: string;
  driverKey: string;
  /** ISO timestamp when this driver became active for the vehicle. */
  since: string;
}

export interface RedisPluginOptions {
  url?: string;
  host?: string;
  port?: number;
  password?: string;
  db?: number;
  keyPrefix?: string;
}

/** One calculator state, as the durable store holds it. */
export interface DurableState {
  calculatorName: string;
  deviceKey: string;
  state: unknown;
  /** When the state lapses, as Redis would have it; null for never. */
  expiresAt: Date | null;
}

/**
 * Where calculator state lives when Redis has forgotten it. Redis stays the
 * read path; a flush or a restart without persistence would otherwise drop
 * every open trip and stop for good.
 */
export interface DurableStates {
  save(rows: DurableState[]): Promise<void>;
  remove(calculatorName: string, deviceKey: string): Promise<void>;
  /** Unexpired states, a page at a time, in a stable order; null once exhausted. */
  loadPage(
    after: { calculatorName: string; deviceKey: string } | null,
    now: Date
  ): Promise<DurableState[]>;
}

export interface StateManager {
  /** Called once, after Postgres is up. */
  attachDurable(store: DurableStates): void;
  /**
   * Runs `fn`, collecting what `setStatesBatch` writes inside it and handing
   * the durable store one statement when `fn` is done, however many stages
   * wrote. Redis is written at once either way.
   */
  batchDurableWrites<T>(fn: () => Promise<T>): Promise<T>;
  getState<T>(calculatorName: string, deviceKey: number | string): Promise<T | null>;
  setState<T>(
    calculatorName: string,
    deviceKey: number | string,
    state: T,
    ttlSeconds?: number
  ): Promise<void>;
  deleteState(calculatorName: string, deviceKey: number | string): Promise<void>;
  getStatesBatch<T>(
    calculatorNames: string[],
    deviceKeys: (number | string)[]
  ): Promise<Map<string, Map<string, T>>>;
  setStatesBatch<T>(
    updates: Array<{
      calculatorName: string;
      deviceKey: number | string;
      state: T;
      ttlSeconds?: number;
    }>
  ): Promise<void>;
  getAllStates<T>(calculatorName: string, limit?: number): Promise<Map<string, T>>;
  /** Get the active driver attributed to a vehicle, or null. */
  getActiveDriver(vehicleId: string): Promise<ActiveDriverState | null>;
  /** Set the active driver attributed to a vehicle. */
  setActiveDriver(vehicleId: string, state: ActiveDriverState, ttlSeconds?: number): Promise<void>;
  /** Batch-get active drivers for a set of vehicles, keyed by vehicleId. */
  getActiveDriversBatch(vehicleIds: string[]): Promise<Map<string, ActiveDriverState>>;
  /** Batch-set active drivers for a set of vehicles. */
  /** Forget who is driving these vehicles — the fob came off the reader. */
  clearActiveDrivers(vehicleIds: string[]): Promise<void>;
  setActiveDriversBatch(
    updates: Array<{ vehicleId: string; state: ActiveDriverState; ttlSeconds?: number }>
  ): Promise<void>;
}

export interface CacheHelper {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds?: number): Promise<void>;
  delete(key: string): Promise<void>;
  getOrSet<T>(key: string, factory: () => Promise<T>, ttlSeconds?: number): Promise<T>;
  invalidatePattern(pattern: string, batchSize?: number): Promise<number>;
}

declare module 'fastify' {
  interface FastifyInstance {
    redis: Redis;
    stateManager: StateManager;
    cache: CacheHelper;
  }
}
