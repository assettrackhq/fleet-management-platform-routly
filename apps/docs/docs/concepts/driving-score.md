---
title: "Driving Score and Efficiency"
description: "How drivers and vehicles are scored from violations per kilometre, and the per-trip Efficiency score beside it."
sidebar_position: 13
---

# Driving Score and Efficiency

Routly rates driving with two scores that answer different questions.

| | Driving Score | Efficiency |
|---|---|---|
| Question | How much of the distance was driven without violations? | How economically was the trip driven? |
| Built from | Violations: speeding, harsh acceleration, braking and cornering | Fuel use, idling, harsh events, speeding and RPM |
| Scale | 0 to 100, levels Excellent / Good / Average / Poor | 0 to 100, bands green / yellow / red |
| Rated per | Vehicle, driver, fleet, trip, day | Trip, rolled up to vehicle, driver, fleet |
| Where | Drivers, Vehicles and Violations tabs | Efficiency tab; the older figure that used to be called "eco score" |

## Driving Score

### Formula

For a vehicle, driver or fleet over a period:

```
D     = total distance of its trips            (km, or seconds in time mode)
cost  = sum over violations of  weight × amount
score = round(100 × (D − cost) / D), kept between 0 and 100
```

`amount` is the kilometres (or seconds) the violation covered, never less than
the floor: 0.1 km, or 6 s in time mode. A point event such as one harsh braking
covers no distance, so without a floor it would cost nothing exactly when it is
sharpest; 6 s is 0.1 km at 60 km/h, so a point event weighs about the same in
either mode.

A score needs enough driving: below the minimum distance (10 km by default) the
score is empty, not 100. The gate always reads kilometres, also in time mode, so
a vehicle that idled all week gets no score rather than a perfect one.

A trip is scored by the same formula with `D` set to the trip's own distance.
Trips still open at the end of the period are left out.

Every score is computed on the server. Switching a criterion off on the page
asks the server again with the remaining criteria; the browser holds no copy of
the formula, so a screen and an exported file cannot disagree.

### Violations

A violation is an interval the [interval engine](./interval-engine.md) recorded
for a criterion, with the weight of the tier it fell into at the moment it closed.
Retuning a weight later does not rescore stored violations: a score stays
reproducible.

| Criterion | Magnitude | Tiers (from → weight, severity) |
|---|---|---|
| Speeding | km/h over the limit, at the worst point | 0 → 1 low, 20 → 3 medium, 40 → 6 high |
| Harsh acceleration | peak g | 0 → 2 medium, 0.45 → 4 high |
| Harsh braking | peak g | 0 → 3 medium, 0.5 → 6 high |
| Harsh cornering | peak g | 0 → 2 medium, 0.45 → 4 high |

Idling is recorded as an interval too but carries no weight by default: it
belongs to Efficiency.

Weights are plain decimals, edited directly on the tier.

Harsh events come from the tracker's accelerometer (Teltonika Green Driving and
equivalents) through two sensor definitions: `harshEvent` (1 acceleration,
2 braking, 3 cornering) and `harshValue` (the peak, in g). A vehicle with no
`harshEvent` sensor falls back to a GPS detector with higher thresholds, its
magnitude converted from m/s² to g so the same tiers apply. The choice is made
per vehicle, not per message, so the two never both count for one vehicle.

### Metric mode

An organisation scores either by **distance** (the default; cost in kilometres in
violation) or by **time** (cost in seconds). The choice is the `metric` of the
`drivingScore` block of the `SCORING` profile.

### Levels

| Level | Default band |
|---|---|
| Excellent | 95 and above |
| Good | 80 to 94 |
| Average | 60 to 79 |
| Poor | below 60 |

The bands are per organisation and must descend: excellent above good above
average.

### Driver attribution

A violation belongs to the driver on the vehicle when it began, from the driver
assignment ([Drivers and assignments](./drivers.md)). A driver's distance is the
sum of the trips carrying their id; trips with no driver fall into an
"Unassigned" row. Changing a trip's driver by hand
(`PATCH /v1/trips/:id/driver`) moves the violations inside the trip's interval
with it, in one transaction. A driver change in the middle of a trip is not split:
the violation keeps the driver it was recorded under.

### Fleet figures

- **Average score**: the mean over the objects that have a score, and the same
  mean over only those with at least one violation.
- **Violations and cost per 100 km.**
- **Trend**: the period is cut in half and each half is scored from its own
  totals, never by averaging per-object scores. The change is
  `(second − first) / first`.
- **Criterion impact**: each criterion's share of the total cost, the five
  largest and the rest as "Other".
- **Per day**: the day's score and the points each criterion cost,
  `100 × cost / D` of that day. When the parts add up to more than 100 they are
  scaled to sum to 100, so a day's bar never overshoots the scale. Organisations
  have no time zone of their own, so a day is counted in the requesting user's
  zone (for a scheduled report, the zone of whoever saved it), and in UTC when
  that is unknown.

### History

Nothing is recomputed for the past. Violations count from the moment the
organisation switched the score on (`since` in the same block); earlier
periods are trimmed by the API and the page shows that data is being collected.

## Efficiency

The score that used to be the only one, now named Efficiency, rates a single trip
and rolls up to vehicles, drivers and the fleet.

Default weights from the `SCORING` profile:

| Component | Weight |
|---|---|
| Fuel efficiency | 40% |
| Idling | 20% |
| Harsh events | 20% |
| Speeding | 15% |
| RPM (over-rev) | 5% |

Efficiency is 100 minus the weighted penalties. When RPM telemetry is absent, its
5% is redistributed proportionally across the other four so the weights still sum
to 100%. Bands: green at 80 and above, yellow from 60 to 79, red below 60.

Per-trip metrics are accumulated at ingest by `EcoDrivingCalculator` and the eco
analysers. `EcoRollupService` derives driver, vehicle and fleet figures; trips
below a minimum distance are too short to score fairly and carry a flat per-event
penalty (`shortTripPenaltyPerEvent`, default 12) instead of a rate. Rollups are
bounded by the same 90 day range limit as reports.

## Configuring

Both scores live in the `SCORING` [analysis profile](./analysis-profiles.md).

- **Driving Score:** metric, bands, minimum distance and start date are the
  `drivingScore` block. A profile without that block has not switched the score
  on. Criterion weights and tiers belong to the criteria themselves, calculators
  in the `CALCULATORS` profile, and a changed weight applies to violations that
  close afterwards.
- **Efficiency:** component weights, bands and penalties, editable in the scoring
  settings screen.

## Reports and API

- `GET /v1/analytics/driving/summary?by=vehicle|driver`, `/daily`, `/violations`
  and `/violations/map` serve the Drivers, Vehicles and Violations tabs. The
  shared filters are `from`, `to` (at most 366 days), `groupIds`, `vehicleIds`,
  `driverIds` and `criteria`.
- The `DRIVING_SCORE` and `VIOLATIONS` report types export and schedule the same
  figures, built by the same code as the page. The PDF carries a header
  (organisation, period, time zone, metric), the fleet figures as cards, a table
  with scores coloured by level, and page numbers.
- `GET /v1/analytics/ecodriving/*` still serves Efficiency.

Every route applies vehicle scope: a caller sees scores only for vehicles their
grants cover.

## Source files

- `apps/backend/src/services/driving/scoreCore.ts`: the formula, levels and gate, pure functions
- `apps/backend/src/services/driving/fetch.ts`: the two indexed reads, violations and trips
- [`fleet-telematics-engine/src/analytics/calculators/engine/builtins/behavior.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/calculators/engine/builtins/behavior.ts): the criteria, their tiers and weights
- [`fleet-telematics-engine/src/analytics/analysis-config/schemas.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/analysis-config/schemas.ts): the `drivingScore` settings and their defaults
- `apps/backend/src/routes/analytics/driving/index.ts`: `/v1/analytics/driving/*`
- [`fleet-telematics-engine/src/analytics/eco/EcoScoringEngine.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/eco/EcoScoringEngine.ts): Efficiency weights, redistribution, formula
- `apps/backend/src/routes/analytics/ecodriving.ts`: `/v1/analytics/ecodriving`
- [`fleet-telematics-engine/src/analytics/analysis-config/defaults.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/analysis-config/defaults.ts): the `SCORING` profile defaults

## Related

- [Analysis profiles and the override ladder](./analysis-profiles.md)
- [Interval engine](./interval-engine.md)
- [Drivers and assignments](./drivers.md)
- [Eco-Driving](../user-guide/eco-driving.md)
