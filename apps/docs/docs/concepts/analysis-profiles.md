---
title: "Analysis profiles and the override ladder"
description: "How thresholds for trips, scoring, fuel, alerts and calculators are resolved from system defaults down to a single vehicle."
sidebar_position: 6
---

# Analysis profiles and the override ladder

A profile is a document per kind at a scope. Five kinds exist: `TRIP` (detection thresholds), `SCORING` (weights and bands), `FUEL` (fill and drain sensitivity), `ALERTS` (per-type overrides), and `CALCULATORS` (interval-engine documents keyed by slug).

## The ladder

`SCOPE_ORDER` is `SYSTEM`, `ORGANIZATION`, `GROUP`, `VEHICLE`. The nearest rung wins. Groups between organisation and vehicle nest: a vehicle in a subgroup resolves through each ancestor, deepest first. Events scope at the vehicle because a threshold that fits one van rarely fits the next; trips and scoring stay at higher rungs by default in the UI.

## Diffs, not snapshots

A layer stores only the keys it overrides, never a full copy. Resolution merges the ladder onto the shipped defaults with `deepMerge`, so a corrected default reaches everyone who never overrode it. Example: the organisation sets `TripProfile.speedThreshold` to 5 while leaving the rest. Resolution takes system defaults (`idleTimeoutMs` 600000, `minTripDurationMs` 60000, `minTripDistanceKm` 0.3), applies the organisation diff (speed 5), then the vehicle diff (nothing), yielding the effective profile.

## Reading the effective value

`` `GET /v1/analysis-profiles/resolved` `` returns the merged profile and which rung each value came from. Reads are cached; the write path invalidates the cache on every edit.

## Editing

Each kind is edited in the settings analysis screens (trip detection, scoring, weights, alert settings). Writes validate against per-kind schemas in `schemas.ts`; a rejected value returns a validation error naming the field. Profile rows carry a `version` bumped on every edit, copied onto trips and scores so a figure stays reproducible after retuning.

## What changes retroactively

Nothing stored is recomputed automatically. Trips already detected and scores already computed keep the profile version they were built with. New messages use the new profile. To rebuild a period, use the backfill endpoints for the affected subsystem.

## Source files

- [`fleet-telematics-engine/src/analytics/analysis-config/resolve.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/analysis-config/resolve.ts): `SCOPE_ORDER`, diffs, `deepMerge`
- [`fleet-telematics-engine/src/analytics/analysis-config/defaults.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/analysis-config/defaults.ts): `DEFAULT_PROFILES`, `TripProfile` and other shapes
- `apps/backend/src/services/analysis-config/AnalysisProfileService.ts`: reads, writes, cache
- [`fleet-telematics-engine/src/analytics/analysis-config/schemas.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/analysis-config/schemas.ts): validation per kind
- `apps/backend/src/routes/analysis-profiles/`: `/v1/analysis-profiles`, `/resolved`, `/v1/alert-settings`
- `apps/backend/prisma/schema.prisma`: model `AnalysisProfile`, enums `AnalysisProfileKind`, `AnalysisScope`

## Related

- [The interval engine](./interval-engine.md)
- [Trips](./trips.md)
- [Driving Score and Efficiency](./driving-score.md)
- [Organisation settings](../user-guide/settings.md)
