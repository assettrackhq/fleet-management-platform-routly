---
title: "Geocoding and place names"
description: "Reverse geocoding of trip endpoints: providers, cache, rate limits and settings."
sidebar_position: 24
---

# Geocoding and place names

Trip start and end points are coordinates; geocoding turns them into addresses. A background poller picks recent trips and fills in missing addresses in batches, and the trips API offers manual and batch geocoding for the rest.

## What gets geocoded

Trip start and end addresses. The poller runs on a timer (`GEOCODING_POLL_INTERVAL_MS`) and picks trips from the recent window (`GEOCODING_RECENT_WINDOW_MINUTES`, default 60), up to `GEOCODING_MAX_TRIPS_PER_RUN` (default 5) per run within a run budget (`GEOCODING_MAX_RUN_MS`, default 60000). A cross-instance lock keeps two instances from geocoding the same trip.

## Providers

Nominatim is the primary provider and Photon the fallback by default. Base URLs are configurable (`GEOCODING_NOMINATIM_URL`, `GEOCODING_PHOTON_URL`), so a self-hoster can point them at a private instance. Coordinates sent to a public service leave the building: use a self-hosted instance for a fleet with location privacy requirements.

## Politeness and cache

Requests are spaced `GEOCODING_REQUEST_DELAY_MS` apart (default 1100 ms) with a timeout of `GEOCODING_REQUEST_TIMEOUT_MS` (default 8000 ms) and `GEOCODING_MAX_RETRIES` (default 2) retries. Results cache for `GEOCODING_CACHE_TTL_SECONDS` (default 2592000, 30 days), keyed by provider and coordinates rounded to `GEOCODING_CACHE_PRECISION` (default 8) decimal places.

## Turning it off or self-hosting

Set `GEOCODING_ENABLED=false` to stop all geocoding; trips keep coordinates and no addresses. To keep addresses private, run your own Nominatim and set the URLs to it.

## Source files

- `apps/backend/src/services/geocoding/GeocodingService.ts`: service
- `apps/backend/src/services/geocoding/providers.ts`: nominatim and photon
- `apps/backend/src/services/geocoding/cache.ts`: result cache and precision
- `apps/backend/src/services/geocoding/rateLimit.ts`: request spacing
- `apps/backend/src/services/geocoding/locks.ts`: cross-instance lock
- `apps/backend/src/plugins/geocoding.ts`: poller
- `apps/backend/src/routes/trips/geocode.ts`: manual and batch geocoding
- `apps/backend/.env.example`: `GEOCODING_*` variables

## Related

- [Trips](./trips.md)
- [Configuration](../self-hosting/configuration.md)
