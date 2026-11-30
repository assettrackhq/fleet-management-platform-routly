import type Redis from 'ioredis';
import type { GeocodingProvider } from './types.js';

const CACHE_PREFIX = 'geocoding:cache:';
const GEOHASH_BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export interface CacheConfig {
  cacheTtlSeconds: number;
  cachePrecision: number;
}

export class GeocodingCache {
  constructor(
    private readonly redis: Redis | undefined,
    private readonly config: CacheConfig
  ) {}

  async get(lat: number, lon: number, providers: GeocodingProvider[]): Promise<string | null> {
    if (!this.redis || this.config.cacheTtlSeconds <= 0) {
      return null;
    }

    const hash = encodeGeohash(lat, lon, this.config.cachePrecision);

    for (const provider of providers) {
      const cached = await this.redis.get(buildCacheKey(provider, hash));
      if (cached) return cached;
    }

    return null;
  }

  async set(lat: number, lon: number, provider: GeocodingProvider, address: string): Promise<void> {
    if (!this.redis || this.config.cacheTtlSeconds <= 0) {
      return;
    }

    const hash = encodeGeohash(lat, lon, this.config.cachePrecision);
    await this.redis.setex(buildCacheKey(provider, hash), this.config.cacheTtlSeconds, address);
  }
}

function buildCacheKey(provider: GeocodingProvider, hash: string): string {
  return `${CACHE_PREFIX}${provider}:${hash}`;
}

/**
 * Encode latitude/longitude to geohash string.
 * Precision 8 gives ~19m accuracy, good for street-level caching.
 */
function encodeGeohash(lat: number, lon: number, precision: number): string {
  let idx = 0;
  let bit = 0;
  let evenBit = true;
  let geohash = '';
  let latMin = -90.0;
  let latMax = 90.0;
  let lonMin = -180.0;
  let lonMax = 180.0;

  while (geohash.length < precision) {
    if (evenBit) {
      const lonMid = (lonMin + lonMax) / 2;
      if (lon >= lonMid) {
        idx = (idx << 1) + 1;
        lonMin = lonMid;
      } else {
        idx = idx << 1;
        lonMax = lonMid;
      }
    } else {
      const latMid = (latMin + latMax) / 2;
      if (lat >= latMid) {
        idx = (idx << 1) + 1;
        latMin = latMid;
      } else {
        idx = idx << 1;
        latMax = latMid;
      }
    }

    evenBit = !evenBit;
    bit++;
    if (bit === 5) {
      geohash += GEOHASH_BASE32.charAt(idx);
      bit = 0;
      idx = 0;
    }
  }

  return geohash;
}
