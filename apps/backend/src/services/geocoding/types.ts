/**
 * Geocoding Service Types
 */

export type GeocodingProvider = 'nominatim' | 'photon';

export interface GeocodingConfig {
  /** Enable/disable the geocoding service */
  enabled: boolean;
  /** Polling interval in milliseconds */
  pollIntervalMs: number;
  /** Delay between geocode requests in milliseconds (Nominatim: 1 req/sec) */
  requestDelayMs: number;
  /** Per-request timeout in milliseconds */
  requestTimeoutMs: number;
  /** Max retry attempts for retryable errors (in addition to the first try) */
  maxRetries: number;
  /** Max trips to process per run */
  maxTripsPerRun: number;
  /** Max runtime per run in milliseconds */
  maxRunMs: number;
  /** Prefer recent trips within this window (minutes) before backlog */
  recentWindowMinutes: number;
  /** Cache TTL for geocoding results in seconds */
  cacheTtlSeconds: number;
  /** Geohash precision for cache keys */
  cachePrecision: number;
  /** Primary provider name */
  primaryProvider: GeocodingProvider;
  /** Fallback providers to try in order */
  fallbackProviders: GeocodingProvider[];
  /** Override base URL for Nominatim */
  nominatimUrl?: string;
  /** Override base URL for Photon */
  photonUrl?: string;
}

export interface GeocodingMetrics {
  /** Total trips geocoded since service start */
  tripsGeocoded: number;
  /** Total error count since service start */
  errorCount: number;
  /** Timestamp of last successful run */
  lastRunAt: Date | null;
  /** Current queue size (trips with null addresses) */
  queueSize: number;
  /** Is the service currently running */
  isRunning: boolean;
}

export interface TripToGeocode {
  id: string;
  startLat: number | null;
  startLon: number | null;
  endLat: number | null;
  endLon: number | null;
  startAddress: string | null;
  endAddress: string | null;
}
