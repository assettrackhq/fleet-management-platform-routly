---
title: "Assets and asset classes"
description: "What a vehicle record is, the POWERED and UNPOWERED classes, and how a status is derived."
sidebar_position: 1
---

# Assets and asset classes

The code calls the record a `Vehicle` and exposes it at `/v1/vehicles`. Some screens say "asset". They mean the same record. This page uses "vehicle" except where the class vocabulary requires "asset".

A vehicle record carries an `ident`, a database `id`, and a plate number. `ident` is the tracker identifier telemetry is keyed by: messages arrive carrying an `ident` and are attached to the vehicle with that `ident`. The `id` is the internal primary key used in API paths such as `` `/v1/vehicles/{id}` ``. The plate number is a human label and is not used for matching.

## Asset classes

`AssetClass` has two values: `POWERED` and `UNPOWERED`. The default for a new vehicle is `POWERED`.

- `POWERED` is anything with an engine and an ignition line: a van, a tractor unit, a wheel loader.
- `UNPOWERED` is anything towed or fixed, such as a trailer. The demo fleet ships four unpowered trailers.

The class decides which statuses apply. Fuel, idle, engine hours, and eco-driving only make sense for `POWERED` vehicles.

## Statuses

`statusesFor` returns the applicable statuses per class:

| Class | Statuses |
|---|---|
| `POWERED` | `moving`, `parked`, `idle`, `offline` |
| `UNPOWERED` | `moving`, `parked`, `offline` (never `idle`) |

`idle` means the engine runs while the vehicle does not move, which an unpowered asset cannot report. A vehicle is `offline` when no message arrived within the offline threshold. The threshold is the organisation setting `status:offlineThresholdMinutes`: default 10 minutes, minimum 1, maximum 1440. When unset, the env default `OFFLINE_THRESHOLD_MINUTES` applies. An admin edits it in the status settings screen.

Labels differ per class: `parked` renders as "Stopped" for powered vehicles, and `offline` renders as "No signal".

## Per-vehicle fields

- `tankVolumeLiters`: tank size used by fuel calculations.
- `speedLimitKph`: per-vehicle limit used by the speeding detector.
- `driverId`: the currently assigned driver (current only; history lives in assignments).
- `groupId`: the group the vehicle belongs to.
- Tracker preset: which tracker family mapping applies (see trackers page).
- `Sensor` rows: the unit’s own sensor list, used instead of the shared tracker mapping.
- Odometer and engine hour offsets: manual calibrations stored beside accumulated totals.

## Lifecycle

Create a vehicle in the vehicles management screens or through the API. A vehicle that stops reporting becomes `offline` after the threshold; its history is kept. Deleting a vehicle removes the record; check the API response for what is cascaded before deleting a vehicle with history you need.

## Source files

- `apps/backend/prisma/schema.prisma`: model `Vehicle`, enum `AssetClass`
- `packages/shared/src/telemetry.ts`: `AssetClasses`, `VehicleStatuses`, `statusesFor`
- `apps/backend/src/services/settings.ts`: offline threshold default 10, min 1, max 1440
- `apps/backend/src/routes/vehicles/`: CRUD, list, summary, track, device, driver, sensors
- `packages/mocks/src/data/`: four unpowered trailers in the demo fleet

## Related

- [Trackers and telemetry parameters](./trackers-and-telemetry.md)
- [Groups](./groups.md)
- [Odometer and engine hours](./odometer-and-engine-hours.md)
- [Managing vehicles and groups](../user-guide/managing-vehicles-and-groups.md)
