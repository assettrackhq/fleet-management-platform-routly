import { cachePrecision, numeric, raw, unlessFalse } from './parsers.js';

export const geocodingSchema = {
  GEOCODING_CACHE_TTL_SECONDS: numeric(2592000).describe(
    'How long a resolved address is cached. Default 2592000; preserves the existing parser and fallback.'
  ),
  GEOCODING_ENABLED: unlessFalse.describe(
    'Reverse-geocodes trip addresses. Only the exact string false disables it; default true (environment gates still apply).'
  ),
  GEOCODING_FALLBACK_PROVIDERS: raw.describe(
    'Providers tried when the primary fails. Default: photon; unknown entries ignored; empty valid list falls back.'
  ),
  GEOCODING_MAX_RETRIES: numeric(2).describe(
    'Retries per provider request. Default 2; preserves the existing parser and fallback.'
  ),
  GEOCODING_MAX_RUN_MS: numeric(60000).describe(
    'Time budget per geocoding run. Default 60000; preserves the existing parser and fallback.'
  ),
  GEOCODING_MAX_TRIPS_PER_RUN: numeric(5).describe(
    'Trips resolved per run. Default 5; preserves the existing parser and fallback.'
  ),
  GEOCODING_NOMINATIM_URL: raw.describe(
    'Nominatim endpoint override. Default: https://nominatim.openstreetmap.org; explicit empty string is retained.'
  ),
  GEOCODING_PHOTON_URL: raw.describe(
    'Photon endpoint override. Default: https://photon.komoot.io; explicit empty string is retained.'
  ),
  GEOCODING_POLL_INTERVAL_MS: numeric(5000).describe(
    'Gap between geocoding queue polls. Default 5000; preserves the existing parser and fallback.'
  ),
  GEOCODING_PRIMARY_PROVIDER: raw.describe(
    'Provider asked first. Default: nominatim; trimmed, lowercased; unknown values fall back.'
  ),
  GEOCODING_RECENT_WINDOW_MINUTES: numeric(60).describe(
    'Trip recency considered per run. Default 60; preserves the existing parser and fallback.'
  ),
  GEOCODING_REQUEST_DELAY_MS: numeric(1100).describe(
    'Delay between provider requests (usage policy). Default 1100; preserves the existing parser and fallback.'
  ),
  GEOCODING_REQUEST_TIMEOUT_MS: numeric(8000).describe(
    'Timeout per provider request. Default 8000; preserves the existing parser and fallback.'
  ),
  GEOCODING_CACHE_PRECISION: cachePrecision.describe(
    'Coordinate rounding for the geocoding cache key. Default: 8; Number conversion with fallback, rounded and clamped to 4..12.'
  ),
};
