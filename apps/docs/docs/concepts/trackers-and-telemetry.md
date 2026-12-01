---
title: "Trackers and telemetry parameters"
description: "What a tracker sends, the typed channels Routly stores, the open sensor map and tracker presets."
sidebar_position: 2
---

# Trackers and telemetry parameters

A tracker sends position and device readings. The backend normalises them into a `NormalizedMessage` and stores the point in the telemetry table. Screens that draw routes, compute trips, or score driving all read these stored points.

## A telemetry message

Fields on a normalised message:

| Field | Unit |
|---|---|
| `ident` | tracker identifier, matched to a vehicle |
| `timestamp` | message time |
| `lat`, `lon` | degrees |
| `altitude` | metres |
| `speed` | km/h |
| `course` | degrees |
| `ignition` | boolean |
| `satellites`, `hdop` | GPS fix quality |
| `gsm_signal` | signal level |
| `fuel_level` | litres |
| `mileage` | device odometer counter, same unit as stored |
| `battery_voltage`, `external_voltage` | volts |
| `sensors` | open map of extra parameters by name |

Values are clamped to plausible ranges when written (`messageRow.ts`). Out-of-range values do not throw; they are limited before storage.

## Typed channels versus the open map

Seven channels are normalised before storage: speed, mileage, fuel, two voltages, ignition, and the driver key. Everything else is kept by name in the open `sensors` map (`openSensors.ts`) and read later through sensor definitions. A tracker that sends `io_239` keeps `io_239` in the stored point; the name `$doorFront` only exists at read time via a mapping. See the sensors page.

## Tracker families and presets

Five families exist: `teltonika`, `queclink`, `concox`, `ruptela`, `custom`. A preset (`trackerPresets.ts`) records how a family reports: which raw parameters carry speed, mileage, fuel, and voltages, and in which units. An admin applies a preset to a vehicle from the device settings; `` `POST /v1/tracker-presets/preview` `` shows how a recent message reads under a preset before applying it. Organisation preset defaults per vehicle type set the starting preset for new vehicles.

## Quality of data

`satellites` and `hdop` describe fix quality. Points that arrive out of order or duplicated are kept as stored; calculators integrate positions between consecutive messages, so a single stray point affects distance only by its own segment.

## Retention

Raw points expire. The retention rule keeps 90 days of raw telemetry, matching the ClickHouse TTL. Screens that need older history (trip logbook entries, scores, reports) read derived rows, which are kept longer. Fuel figures for 30 and 90 day periods depend on raw points still being present.

## Source files

- [`fleet-telematics-engine/src/store/message.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/store/message.ts): `NormalizedMessage`
- [`fleet-telematics-engine/src/ingest/normalizer/`](https://github.com/assettrackhq/fleet-telematics-engine/tree/main/packages/fleet-telematics-engine/src/ingest/normalizer): raw parameters to channels
- [`fleet-telematics-engine/src/store/messageRow.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/store/messageRow.ts): channel to column mapping and clamping
- [`fleet-telematics-engine/src/store/openSensors.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/store/openSensors.ts): the open `sensors` map
- [`fleet-telematics-engine/src/ingest/constants/trackerPresets.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/ingest/constants/trackerPresets.ts): preset definitions per family
- `apps/backend/src/routes/trackerPresets/index.ts`: `/v1/tracker-presets`
- `apps/backend/src/routes/trackerPresets/preview.ts`: `/v1/tracker-presets/preview`
- `deploy/docker/clickhouse/migrations/`: telemetry table columns

## Related

- [Sensors: definitions, mappings and calibration](./sensors.md)
- [Telemetry ingestion and data flow](../architecture/telemetry-ingestion.md)
- [Fuel](./fuel.md)
