---
title: "The interval engine"
description: "Calculators, activities and counters: how Routly turns a message stream into trips, idling, speeding and visits."
sidebar_position: 5
---

# The interval engine

The interval engine turns the message stream into intervals. A calculator is a document that says when an interval is open. An activity is the stored interval: begin, end, type (the calculator slug), severity, metrics, and driver. A counter accumulates a metric while the interval is open.

## Calculator document

Fields in `calculatorSchema`: `slug`, `name`, `severity`, `isEnabled`, `partitionBy`, `selectors`, `behavior` (for example `minActiveS`, `maxActiveS`, idle timeout), `counters`, and lifecycle hooks `onStart` and `onEnd`. The `trip` builtin is the worked example: speed selector, idle timeout, minimum duration and distance, distance and route counters.

## Selectors

Selectors AND together. Three kinds exist: expression selectors over the message, geofence selectors (empty means the calculator partition), and activity selectors that depend on another calculator being open. See the expressions page for the expression half.

## Built-in calculators

Entries in `BUILTIN_CALCULATORS`:

| Slug | Meaning |
|---|---|
| `trip` | a journey between stops |
| `idle` | engine on, not moving |
| `speeding` | above the limit |
| `stop` | short pause inside a trip |
| `parking` | parked between trips |
| `geofence-visit` | stay inside a zone |
| `connectivity` | vehicle silent |

Trip defaults must equal `DEFAULT_TRIP_PROFILE` so the engine and the trip API agree on what a trip is.

## Counters and metrics

Counters are streaming: values, sums, distance, route, first and last position. They must be self-sufficient because raw points expire after 90 days while activities stay. The route counter caps at 10000 points.

## Partitions

One calculator holds several intervals at once through `partitionBy`. A `geofence-visit` partitioned by zone keeps one open visit per geofence instead of one global visit.

## State, sweeping, and silence

Per-vehicle engine state lives in Redis under keys like `` `interval:{slug}` `` with a 36 hour TTL. A sweeper timer closes intervals left open when messages stop. The connectivity monitor watches for silent vehicles and opens an interval backdated to the last message.

## Configuring calculators

Calculators live in the `CALCULATORS` kind of the analysis profile ladder. The super admin console edits them; an organisation overrides a threshold without redefining the calculator. See the analysis profiles page.

## Activities API and lifecycle alerts

`` `GET /v1/activities` `` lists activities with a summary endpoint beside it. `onStart` and `onEnd` hooks feed the alert pipeline, so an interval opening or closing can raise an alert. The admin backfill endpoint recomputes a period after a configuration fix.

## Relation to the older calculators

`pipeline.ts` still runs the legacy calculators (`TripCalculator`, `IdleCalculator`, `SpeedCalculator`, `HarshEventCalculator`, `FuelCalculator`, `GeofenceCalculator`, `EcoDrivingCalculator`) beside the engine. The engine owns intervals and activities; the legacy calculators own events and per-trip metrics. Both run during ingest.

## Source files

- [`fleet-telematics-engine/src/analytics/calculators/engine/IntervalEngine.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/calculators/engine/IntervalEngine.ts): feeds messages through calculators, writes `Activity` rows
- [`fleet-telematics-engine/src/analytics/calculators/engine/schema.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/calculators/engine/schema.ts): `calculatorSchema`
- [`fleet-telematics-engine/src/analytics/calculators/engine/builtins.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/calculators/engine/builtins.ts): `BUILTIN_CALCULATORS`
- [`fleet-telematics-engine/src/analytics/calculators/engine/sweeper.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/calculators/engine/sweeper.ts): closes intervals left open, 36 hour state TTL
- [`fleet-telematics-engine/src/analytics/calculators/engine/connectivity.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/calculators/engine/connectivity.ts): silence monitor
- [`fleet-telematics-engine/src/analytics/calculators/pipeline.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/calculators/pipeline.ts): engine position in the ingest pipeline
- `apps/backend/src/routes/activities/`: `/v1/activities` list, summary, detail
- `apps/backend/prisma/schema.prisma`: model `Activity`

## Related

- [Analysis profiles and the override ladder](./analysis-profiles.md)
- [Expressions](./expressions.md)
- [Trips](./trips.md)
- [Calculators](../admin-console/calculators.md)
- [Background jobs and timers](../architecture/background-jobs.md)
