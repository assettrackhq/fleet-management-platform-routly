import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { config as envConfig } from '../config/env.js';
import { type GeocodingConfig, GeocodingService } from '../services/geocoding/index.js';

interface GeocodingPluginOptions {
  /** Enable/disable geocoding service (default: true) */
  enabled?: boolean;
  /** Polling interval in milliseconds (default: 30000) */
  pollIntervalMs?: number;
  /** Delay between requests in milliseconds (default: 1100) */
  requestDelayMs?: number;
  /** Request timeout in milliseconds (default: 8000) */
  requestTimeoutMs?: number;
  /** Max retry attempts for retryable errors (default: 2) */
  maxRetries?: number;
  /** Max trips per run (default: 5) */
  maxTripsPerRun?: number;
  /** Max runtime per run in ms (default: 60000) */
  maxRunMs?: number;
  /** Recent window minutes to prioritize (default: 60) */
  recentWindowMinutes?: number;
  /** Cache TTL in seconds (default: 2592000) */
  cacheTtlSeconds?: number;
  /** Geohash precision for cache keys (default: 8) */
  cachePrecision?: number;
  /** Primary geocoding provider */
  primaryProvider?: 'nominatim' | 'photon';
  /** Fallback providers to try in order */
  fallbackProviders?: Array<'nominatim' | 'photon'>;
  /** Override Nominatim base URL */
  nominatimUrl?: string;
  /** Override Photon base URL */
  photonUrl?: string;
}

/**
 * Geocoding plugin for Fastify
 *
 * Provides background geocoding service that polls for trips with missing addresses
 * and geocodes them using Nominatim API with proper rate limiting.
 *
 * Requires the prisma plugin to be registered first.
 */
async function geocodingPlugin(fastify: FastifyInstance, options: GeocodingPluginOptions) {
  // Ensure prisma is available
  if (!fastify.prisma) {
    throw new Error('Geocoding plugin requires prisma plugin to be registered first');
  }

  // Build config from options and environment
  const config: Partial<GeocodingConfig> = {
    enabled: options.enabled ?? envConfig.GEOCODING_ENABLED,
    pollIntervalMs: options.pollIntervalMs ?? envConfig.GEOCODING_POLL_INTERVAL_MS,
    requestDelayMs: options.requestDelayMs ?? envConfig.GEOCODING_REQUEST_DELAY_MS,
    requestTimeoutMs: options.requestTimeoutMs ?? envConfig.GEOCODING_REQUEST_TIMEOUT_MS,
    maxRetries: options.maxRetries ?? envConfig.GEOCODING_MAX_RETRIES,
    maxTripsPerRun: options.maxTripsPerRun ?? envConfig.GEOCODING_MAX_TRIPS_PER_RUN,
    maxRunMs: options.maxRunMs ?? envConfig.GEOCODING_MAX_RUN_MS,
    recentWindowMinutes: options.recentWindowMinutes ?? envConfig.GEOCODING_RECENT_WINDOW_MINUTES,
    cacheTtlSeconds: options.cacheTtlSeconds ?? envConfig.GEOCODING_CACHE_TTL_SECONDS,
    cachePrecision: options.cachePrecision ?? envConfig.GEOCODING_CACHE_PRECISION,
    primaryProvider:
      options.primaryProvider ?? parseProvider(envConfig.GEOCODING_PRIMARY_PROVIDER, 'nominatim'),
    fallbackProviders:
      options.fallbackProviders ??
      parseProviderList(envConfig.GEOCODING_FALLBACK_PROVIDERS, ['photon']),
    nominatimUrl: options.nominatimUrl ?? envConfig.GEOCODING_NOMINATIM_URL,
    photonUrl: options.photonUrl ?? envConfig.GEOCODING_PHOTON_URL,
  };

  // Create service instance
  const geocodingService = new GeocodingService(fastify.prisma, fastify.log, fastify.redis, config);

  // Decorate fastify with service
  fastify.decorate('geocoding', geocodingService);

  // Start service when server is ready
  fastify.addHook('onReady', async () => {
    geocodingService.start();
  });

  // Stop service on server close.
  //
  // Awaited: `stop()` waits for a run in flight to finish, and without the
  // await this hook resolved immediately — so Fastify went on to close the
  // Redis connection underneath a worker that was still using it.
  fastify.addHook('onClose', async () => {
    await geocodingService.stop();
  });

  fastify.log.info('Geocoding plugin registered');
}

const PROVIDERS = ['nominatim', 'photon'] as const;

function isProvider(value: string): value is (typeof PROVIDERS)[number] {
  return PROVIDERS.includes(value as (typeof PROVIDERS)[number]);
}

function parseProvider(value: string | undefined, fallback: (typeof PROVIDERS)[number]) {
  if (!value) return fallback;
  const normalized = value.trim().toLowerCase();
  return isProvider(normalized) ? normalized : fallback;
}

function parseProviderList(
  value: string | undefined,
  fallback: Array<(typeof PROVIDERS)[number]>
): Array<(typeof PROVIDERS)[number]> {
  if (!value) return fallback;
  const providers = value
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter((item): item is (typeof PROVIDERS)[number] => isProvider(item));
  return providers.length > 0 ? providers : fallback;
}

export default fp(geocodingPlugin, {
  name: 'geocoding',
  fastify: '5.x',
  dependencies: ['prisma', 'redis'],
});

// Type augmentation for Fastify
declare module 'fastify' {
  interface FastifyInstance {
    geocoding: GeocodingService;
  }
}
