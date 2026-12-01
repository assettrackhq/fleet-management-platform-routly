---
title: "Geofences"
description: "Zones, categories, enter and exit events, dwell limits and speed limits inside zones."
sidebar_position: 10
---

# Geofences

A geofence is a named zone. The `GeofenceCalculator` watches positions against zones and writes `GeofenceEvent` rows on transitions. Zones also feed the `geofence-visit` interval and the `GEOFENCE` event trigger.

## Shapes

`GeofenceType` is `POLYGON` or `CIRCLE`. A polygon stores an ordered ring of coordinates; a circle stores a centre and a radius. Point checks use haversine distance, point-in-polygon, and point-in-circle from the shared geometry module. There is no enforced vertex limit; keep polygons small enough to edit.

## Categories

`GeofenceCategory` has twelve values: `DEPOT`, `WAREHOUSE`, `CUSTOMER`, `WORK_SITE`, `GAS_STATION`, `SERVICE_CENTER`, `REST_AREA`, `NO_GO_ZONE`, `DANGER_ZONE`, `SCHOOL_ZONE`, `TERRITORY`, `CUSTOM`. A category changes colour and filtering. Behavioural difference: zone speed limits and dwell parameters are set per zone regardless of category; rules may match specific categories such as `NO_GO_ZONE`.

## Events

`GeofenceEventType` has five values:

| Type | Fires when |
|---|---|
| `ENTER` | a vehicle crosses into the zone |
| `EXIT` | a vehicle leaves the zone |
| `DWELL_MIN_ALERT` | a stay ends before the minimum dwell minutes |
| `DWELL_MAX_ALERT` | a stay exceeds the maximum dwell minutes |
| `SPEEDING_IN_ZONE` | speed exceeds the zone speed limit while inside |

Dwell minutes and the zone speed limit are per-zone parameters.

## Groups and scope

`GeofenceGroup` collects zones for management. A zone applies fleet-wide unless rules or calculator configuration narrow it; alert rules can scope by geofence so only chosen zones page chosen people.

## Point checks

`` `POST /v1/geofences/check-point` `` answers which zones contain a point. Use it to test a zone after drawing it, or to resolve a single coordinate without waiting for telemetry.

## Limits

Zone sets are cached per organisation (`GeofenceConfigLoader`) and reloaded on change. The phone shows zone detail but does not render zone geometry; editing happens in the web zone editor.

## Source files

- `apps/backend/prisma/schema.prisma`: `Geofence`, `GeofenceGroup`, `GeofenceEvent`, enums `GeofenceType`, `GeofenceCategory`, `GeofenceEventType`
- `apps/backend/src/routes/geofences/`: CRUD, groups, events, check-point
- [`fleet-telematics-engine/src/analytics/calculators/GeofenceCalculator.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/calculators/GeofenceCalculator.ts): transitions and dwell
- `apps/backend/src/services/calculators/GeofenceConfigLoader.ts`: cached zone set per organisation
- `fleet-telematics-engine` (`src/analytics/geometry.ts` in its repository): haversine, point in polygon and circle

## Related

- [Events and event types](./events.md)
- [Alerts, rules and notifications](./alerts-and-notifications.md)
- [Geofences (zones)](../user-guide/geofences.md)
