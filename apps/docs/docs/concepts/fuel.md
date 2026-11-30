---
title: "Fuel"
description: "How fuel level becomes consumption, fills and drains, quality indicators and cost."
sidebar_position: 12
---

# Fuel

Fuel starts as a level channel: the typed `fuel_level` or a calibrated open sensor, plus the tank volume on the vehicle. Level normalisation applies calibration before any calculation. From the level series, the backend derives fills, drains, consumption, quality, and cost.

## Inputs

The `fuel_level` channel carries litres. Vehicles without a fuel sensor contribute no fuel metrics; their eco fuel component is absent rather than zero. Tank volume comes from the vehicle record.

## Fills and drains

`FuelCalculator` detects changes in level:

| Constant | Value | Meaning |
|---|---|---|
| Minimum fill | 5 L | smaller increases are noise |
| Minimum drain | 5 L | smaller decreases are noise |
| Noise filter | 2 L | changes below this are ignored |
| Drain window | 5 minutes | a sudden drop indicates a drain |
| Maximum drain | 200 L | above a typical tank, rejected |
| Maximum drain rate | 1.0 L/s | faster than siphoning, rejected as noise |

A drain is only raised while the vehicle is stationary: a vehicle under way is consuming, not being drained. Sensitivity lives in the `FUEL` analysis profile. A drain event can trigger alerts like any event.

## Consumption and efficiency

Consumption per period is computed from level changes plus distance, per vehicle and fleet. Figures for 30 and 90 day periods depend on raw telemetry retention: once raw points expire, older periods cannot be recomputed.

## Data quality

`` `GET /v1/fuel/quality` `` returns a per-vehicle quality indicator. Vehicles with steady reporting and plausible levels read good; gaps, flat lines, and rejected noise read poor. The fuel overview shows the badge beside each vehicle.

## Cost

Price per litre and currency come from the organisation `fuel:pricing` setting, falling back to `FUEL_PRICE_PER_LITER` and `FUEL_CURRENCY` env defaults (`0` and `USD`). Cost is price times consumed litres wherever fuel cost is shown.

## Export

Fuel overview and events export to CSV and Excel from the fuel export endpoints.

## Source files

- `apps/backend/src/services/calculators/FuelCalculator.ts`: fill and drain detection
- `apps/backend/src/services/normalizer/fuel.ts`: level normalisation and calibration use
- `apps/backend/src/routes/fuel/`: overview, timeseries, events, quality, export
- `apps/backend/src/services/settings.ts`: fuel pricing setting `fuel:pricing`
- `apps/backend/src/services/analysis-config/defaults.ts`: the `FUEL` profile

## Related

- [Analysis profiles and the override ladder](./analysis-profiles.md)
- [Sensors: definitions, mappings and calibration](./sensors.md)
- [Fuel](../user-guide/fuel.md)
- [Data retention](../self-hosting/data-retention.md)
