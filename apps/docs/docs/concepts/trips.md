---
title: "Trips"
description: "How a trip is detected, what is recorded about it and how it is classified, geocoded and exported."
sidebar_position: 7
---

# Trips

A trip is a journey between stops. Detection uses the `TRIP` profile: speed threshold 3 (km/h), idle timeout 10 minutes, minimum duration 60 seconds, minimum distance 0.3 km. A stop shorter than the idle timeout pauses the trip; a longer one ends it, so a delivery stop does not split a journey. Trips shorter or smaller than the minimums are discarded as noise. Thresholds are configurable through the `TRIP` profile.

## Stops and parking

The Trips domain holds three types: `trip`, `parking`, and `stop`. A stop is a short pause inside a trip; parking is the stationary period between trips. The interval engine mirrors them with `trip`, `stop`, and `parking` calculators.

## Where a trip is stored

A trip is an `Activity` row of kind `trip` with a `TripDetail` row beside it: the activity holds what the calculator measured (times, distance, duration, top speed, end points, fuel, eco score) and the detail holds what people edit (type, category, tags, rate, customer, project, notes, addresses). The logbook, the trips API and the interval queries all read these rows. Average speed and fuel economy are computed when a trip is read, not stored.

## Logbook features

- Classification with `TripType`: `UNCLASSIFIED`, `BUSINESS`, `PERSONAL`, `COMMUTE`, including bulk classify.
- Notes on a trip.
- Expenses with `ExpenseType`: `TOLL`, `PARKING`, `FUEL`, `MEAL`, `OTHER`.
- Export to CSV and Excel from the trips export endpoints.

## Addresses

Start and end addresses are reverse geocoded in the background. See the geocoding page for providers, rate limits, and cache.

## Rebuilding trips

A recalculation (`POST /v1/trips/recalculate`, or the recalculation job) replays stored telemetry on the unit's current settings and rewrites the trips for a period. A trip that carries notes, expenses or a person's classification keeps its row and its entries. Use it after fixing a threshold that mis-split journeys. A trip has no `TRIP_START`/`TRIP_END` event rows; alerts and webhooks for it fire once, when the trip closes.

## Source files

- [`fleet-telematics-engine/src/analytics/calculators/TripCalculator.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/calculators/TripCalculator.ts): detection state machine
- [`fleet-telematics-engine/src/analytics/analysis-config/defaults.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/analysis-config/defaults.ts): `TripProfile` defaults
- `apps/backend/src/routes/trips/`: list, detail, update, expenses, geocode, export
- `apps/backend/prisma/schema.prisma`: `Activity`, `TripDetail`, `TripExpense`, enums `TripType`, `ExpenseType`
- `apps/backend/src/routes/vehicles/track.ts`: track points for drawing a route

## Related

- [The interval engine](./interval-engine.md)
- [Geocoding and place names](./geocoding.md)
- [Trips and the logbook](../user-guide/trips.md)
- [Fuel](./fuel.md)
