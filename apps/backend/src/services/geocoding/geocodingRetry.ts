import type { FastifyBaseLogger } from 'fastify';
import type { GeocodingCache } from './cache.js';
import { GeocodingError, reverseGeocode } from './providers.js';
import { delay, type GeocodingRateLimiter } from './rateLimit.js';
import type { GeocodingConfig, GeocodingProvider } from './types.js';

export interface RetryDeps {
  cache: GeocodingCache;
  rateLimiter: GeocodingRateLimiter;
  log: FastifyBaseLogger;
  config: Pick<
    GeocodingConfig,
    | 'maxRetries'
    | 'nominatimUrl'
    | 'photonUrl'
    | 'requestTimeoutMs'
    | 'primaryProvider'
    | 'fallbackProviders'
  >;
}

/**
 * One address, through the provider chain with retries.
 *
 * Cache first, then primary through fallbacks, each with exponential backoff
 * on retryable failures. A provider that says "do not retry" (over quota,
 * malformed request) ends the walk immediately rather than burning the
 * remaining attempts on an answer that is not coming.
 */
export async function reverseGeocodeWithRetry(
  deps: RetryDeps,
  lat: number,
  lon: number
): Promise<string | null> {
  const providers = getProviderChain(deps.config);
  const cached = await deps.cache.get(lat, lon, providers);
  if (cached) return cached;

  const providerConfig = {
    nominatimUrl: deps.config.nominatimUrl,
    photonUrl: deps.config.photonUrl,
    requestTimeoutMs: deps.config.requestTimeoutMs,
  };

  for (const provider of providers) {
    const address = await tryProvider(deps, lat, lon, provider, providerConfig);
    if (address) {
      await deps.cache.set(lat, lon, provider, address);
      return address;
    }
  }
  return null;
}

async function tryProvider(
  deps: RetryDeps,
  lat: number,
  lon: number,
  provider: GeocodingProvider,
  config: { nominatimUrl?: string; photonUrl?: string; requestTimeoutMs: number }
): Promise<string | null> {
  const attempts = Math.max(0, deps.config.maxRetries) + 1;
  let backoffMs = 500;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    await deps.rateLimiter.acquire();
    try {
      return await reverseGeocode(lat, lon, provider, config);
    } catch (error) {
      const retryable = error instanceof GeocodingError ? error.retryable : true;
      if (!retryable || attempt === attempts) {
        deps.log.warn({ err: error, lat, lon, provider }, 'Reverse geocode failed');
        return null;
      }
      await delay(backoffMs);
      backoffMs = Math.min(backoffMs * 2, 5000);
    }
  }
  return null;
}

export function getProviderChain(
  config: Pick<GeocodingConfig, 'primaryProvider' | 'fallbackProviders'>
): GeocodingProvider[] {
  return [...new Set([config.primaryProvider, ...config.fallbackProviders].filter(Boolean))];
}
