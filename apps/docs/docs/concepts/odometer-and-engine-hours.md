---
title: "Odometer and engine hours"
description: "Accumulated totals per vehicle: how they are computed from messages and calibrated by hand."
sidebar_position: 15
---

# Odometer and engine hours

Odometer and engine hours are running totals that outlive the messages they were computed from. They are stored per vehicle in `VehicleAccumulator`, one row per `AccumulatorKind` (`ODOMETER`, `ENGINE_HOURS`). Totals persist across restarts and silence; an interval counter in Redis cannot promise that.

## What is accumulated

- `ODOMETER` in metres. Expressions read it as `odometer`.
- `ENGINE_HOURS` in seconds. Expressions read it as `engineHours`.

## How

The accumulator folds each batch of messages: positions between consecutive messages add distance; engine time accrues forward from a message while ignition is on. When the device reports its own counter, the accumulator follows it without jumping the reading to the device number: `deviceRaw` tracks the last seen device value and only the delta is added.

## Calibration

Setting the odometer to a known value stores an `offset` and never rewrites `raw`. The reading is `raw + offset`, so history stays intact and the correction is visible. Calibration goes through the vehicle accumulator endpoints, which check the caller role:

```bash
curl -H "x-api-key: rk_your_api_key" https://api.example.com/v1/vehicles/{id}/accumulators
```

The response carries `raw`, `offset`, and the reading per kind. Behaviour is covered by integration tests against a real database.

## Consumers

Maintenance plans measure distance and engine-time legs against these totals. Expressions can read both names for selectors and triggers.

## Source files

- `apps/backend/src/services/sensors/accumulators.ts`: pure accumulation: raw, offset, device counter following
- `apps/backend/src/services/sensors/AccumulatorService.ts`: folds a batch and stores
- `apps/backend/src/routes/vehicles/accumulators.ts`: read and calibrate endpoints
- `apps/backend/prisma/schema.prisma`: model `VehicleAccumulator`, enum `AccumulatorKind`
- `apps/backend/src/test/integration/accumulators.test.ts`: behaviour proven against a real database

## Related

- [Maintenance](./maintenance.md)
- [Sensors: definitions, mappings and calibration](./sensors.md)
