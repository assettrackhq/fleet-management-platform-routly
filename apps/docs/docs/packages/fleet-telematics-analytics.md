---
title: "Package: fleet-telematics-analytics"
description: "Geometry, geofence shapes, scoring curve and the state-store port, extracted under Apache-2.0."
sidebar_position: 8
---

# Package: fleet-telematics-analytics

## Purpose

Messages in, facts out. The package answers what a fleet asks of raw GPS messages: where a vehicle drove, how long it idled, where it sped or braked hard, and what a driver's score is. It has no server, no database and no scheduler. Feeding it and storing what it answers are the application's job.

## What is in the package

One entry point: `src/index.ts` re-exports four modules, and deep imports into `src/` are not public API.

| Module | Exports |
|---|---|
| `geometry.ts` | `haversineDistance()` in metres, `isPointInPolygon()` by ray casting over GeoJSON lon/lat pairs, `isPointInCircle()`, `toRad()` |
| `geofences.ts` | `GeofenceData` (`POLYGON` or `CIRCLE`, with centre, radius, alerts, dwell windows and active times), `GeofenceMatch`, `VehicleGeofenceState`, `GeofenceCheckResult`, `GeoJSONPolygon` |
| `scoring.ts` | `PENALTY_TO_SCORE` curve with `penaltyToScore()`, `VIOLATION_TYPES`, `getViolationEventTypes()`, `eventTypeToSlug()` |
| `ports.ts` | `StateStore` (`get`, `set` with optional TTL, `del`): where a stateful calculator keeps what it knows between two messages |

`StateStore` is the only port defined: Redis in production, a `Map` in tests. `ConfigStore` arrives with the calculators; shaping it now would copy the schema it is meant to hide.

## Extraction status

From `README.md`:

| In the package | Still in Routly, and why |
|---|---|
| Geometry, geofence shapes, scoring curve, `StateStore` | Calculators (trips, idle, speeding, harsh driving, fuel, eco, driver): reach into Prisma and need `ConfigStore` first |
| | Normaliser and sensor mapping: depend on `CalibrationPoint` and `isUsableCalibration` next to private Zod schemas |

## Use outside Routly

The package is `private: true`: nothing is published yet, and the flag stops an accidental publish. It comes off on release day. Until then it is workspace-only:

```ts
import { haversineDistance, penaltyToScore } from 'fleet-telematics-analytics';
```

## Licence

Apache-2.0, so it can be used in closed products.

## Source files

- `packages/fleet-telematics-analytics/README.md`
- `packages/fleet-telematics-analytics/package.json`
- `packages/fleet-telematics-analytics/src/index.ts`
- `packages/fleet-telematics-analytics/src/geometry.ts`
- `packages/fleet-telematics-analytics/src/geofences.ts`
- `packages/fleet-telematics-analytics/src/scoring.ts`
- `packages/fleet-telematics-analytics/src/ports.ts`

## Related

- [Package: fleet-telematics-store](./fleet-telematics-store.md)
- [The interval engine](../concepts/interval-engine.md)
