import type { PrismaClient } from '@prisma/client';
import type { FastifyBaseLogger } from 'fastify';
import type Redis from 'ioredis';
import { GeocodingCache } from './cache.js';
import { type QueueTickState, runQueueTick } from './geocodingQueue.js';
import { getProviderChain, reverseGeocodeWithRetry } from './geocodingRetry.js';
import { GeocodingLocks } from './locks.js';
import { delay, GeocodingRateLimiter } from './rateLimit.js';
import type { GeocodingConfig, GeocodingMetrics } from './types.js';

/** Defaults for an operator who configures nothing. */
const DEFAULT_CONFIG: GeocodingConfig = {
  enabled: true,
  pollIntervalMs: 5000,
  requestDelayMs: 1100,
  requestTimeoutMs: 8000,
  maxRetries: 2,
  maxTripsPerRun: 5,
  maxRunMs: 60000,
  recentWindowMinutes: 60,
  cacheTtlSeconds: 30 * 24 * 60 * 60,
  cachePrecision: 8,
  primaryProvider: 'nominatim',
  fallbackProviders: ['photon'],
};

/**
 * Background service that geocodes trip addresses.
 * Polls database for trips with missing addresses and processes them
 * with proper rate limiting (1 request per second).
 */
export class GeocodingService {
  private readonly prisma: PrismaClient;
  private readonly log: FastifyBaseLogger;
  private readonly config: GeocodingConfig;
  private readonly cache: GeocodingCache;
  private readonly locks: GeocodingLocks;
  private readonly rateLimiter: GeocodingRateLimiter;

  private intervalId: ReturnType<typeof setInterval> | null = null;
  private stopRequested = false; // BUG-029 fix: Flag for graceful shutdown
  /**
   * The queue runner's mutable half: whether a tick is running, how many
   * consecutive ticks found nothing, when the next one may fire. Most ticks
   * find an empty queue, so this is what keeps the five-second poll from
   * spending the night asking an empty question.
   */
  private readonly tick: QueueTickState = { isProcessing: false, idleTicks: 0, nextPollAt: 0 };
  private metrics: GeocodingMetrics = {
    tripsGeocoded: 0,
    errorCount: 0,
    lastRunAt: null,
    queueSize: 0,
    isRunning: false,
  };

  constructor(
    prisma: PrismaClient,
    log: FastifyBaseLogger,
    redis?: Redis,
    config?: Partial<GeocodingConfig>
  ) {
    this.prisma = prisma;
    this.log = log;
    this.config = { ...DEFAULT_CONFIG, ...config };
    const instanceId = `geocode-${Math.random().toString(36).slice(2, 8)}`;

    this.cache = new GeocodingCache(redis, {
      cacheTtlSeconds: this.config.cacheTtlSeconds,
      cachePrecision: this.config.cachePrecision,
    });
    this.locks = new GeocodingLocks(redis, instanceId);
    this.rateLimiter = new GeocodingRateLimiter(redis, instanceId, this.config.requestDelayMs);
  }

  isEnabled(): boolean {
    return this.config.enabled;
  }

  /** A new trip has arrived: geocode it now, whatever the backoff had decided. */
  trigger(): void {
    if (!this.config.enabled || this.tick.isProcessing) return;
    this.tick.idleTicks = 0;
    this.tick.nextPollAt = 0;
    setImmediate(() => this.processNextTrip());
  }

  start(): void {
    if (!this.config.enabled) {
      this.log.info('GeocodingService disabled by config');
      return;
    }
    if (this.intervalId) {
      this.log.warn('GeocodingService already running');
      return;
    }
    this.stopRequested = false;
    this.metrics.isRunning = true;
    this.log.info({ pollIntervalMs: this.config.pollIntervalMs }, 'GeocodingService started');
    this.processNextTrip();
    this.intervalId = setInterval(() => this.processNextTrip(), this.config.pollIntervalMs);
  }

  /**
   * BUG-029 fix: Graceful stop that waits for current processing to complete
   */
  async stop(): Promise<void> {
    this.stopRequested = true;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    // Wait for current processing to complete (max 30 seconds)
    const maxWaitMs = 30000;
    const startTime = Date.now();
    while (this.tick.isProcessing && Date.now() - startTime < maxWaitMs) {
      await delay(100);
    }

    if (this.tick.isProcessing) {
      this.log.warn('GeocodingService stop timed out, processing still in progress');
    }

    this.metrics.isRunning = false;
    this.log.info('GeocodingService stopped');
  }

  getMetrics(): GeocodingMetrics {
    return { ...this.metrics };
  }

  /**
   * Public method for on-demand reverse geocoding with rate limiting.
   * Used by route handlers for single-trip or batch geocoding requests.
   */
  async reverseGeocodeWithRateLimit(lat: number, lon: number): Promise<string | null> {
    return this.reverseGeocodeWithRetry(lat, lon);
  }

  /**
   * The cached address for a position, or null — never a provider call.
   *
   * For screens that resolve many positions at once. Nominatim allows one
   * request a second, so a fleet of five hundred vehicles cannot be geocoded to
   * paint a table; the ones already in the cache are free, and the rest are
   * blank until the queue reaches them.
   */
  async lookupCachedAddress(lat: number, lon: number): Promise<string | null> {
    return this.cache.get(lat, lon, getProviderChain(this.config));
  }

  /** One tick, delegated: the queue walk itself lives in `geocodingQueue.ts`. */
  private async processNextTrip(): Promise<void> {
    await runQueueTick(
      {
        prisma: this.prisma,
        log: this.log,
        locks: this.locks,
        config: this.config,
        metrics: this.metrics,
        reverseGeocode: (lat, lon) => this.reverseGeocodeWithRetry(lat, lon),
        isStopping: () => this.stopRequested,
      },
      this.tick
    );
  }

  private async reverseGeocodeWithRetry(lat: number, lon: number): Promise<string | null> {
    return reverseGeocodeWithRetry(
      { cache: this.cache, rateLimiter: this.rateLimiter, log: this.log, config: this.config },
      lat,
      lon
    );
  }
}
