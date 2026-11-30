---
title: "Package: fleet-telematics-store"
description: "Telemetry storage shapes with PostgreSQL and ClickHouse behind one interface."
sidebar_position: 9
---

# Package: fleet-telematics-store

## Purpose

One interface over two engines, chosen by configuration rather than by import. A fleet writes a position every few seconds per vehicle and then asks for a month of them at once; the storage sits behind one interface so either engine can serve it.

## Exports

`src/index.ts` declares four shapes and nothing else: no engine, no client, no SQL.

| Shape | Role |
|---|---|
| `TelemetryRow` | One stored position, flattened. Column names are the storage's, not the protocol's. |
| `TelemetryStats` | What a period adds up to, answered by the store instead of reading every row: point counts, speeds, distance, ignition points, first and last timestamps and fuel, with optional averages. |
| `TrackPoint` | A position reduced to what a line on a map needs: timestamp, lat, lon, speed, course, ignition. |
| `TrackOptions` | `limit` plus server-side `sampling`: a month of driving is more points than any map can draw. |

## Extraction status

The shapes moved here because they were declared inside the ClickHouse plugin, which meant the PostgreSQL implementation imported its own contract from its rival's folder. `TelemetryStore`, its `NormalizedMessage` input, and the query/result types live in this package. Routly selects the ClickHouse or Postgres implementation in `plugins/telemetry/`.

## Licence

Apache-2.0, so it can be used in closed products. `private: true` is deliberate: it stops an accidental publish and comes off on release day.

## Source files

- `packages/fleet-telematics-store/README.md`
- `packages/fleet-telematics-store/package.json`
- `packages/fleet-telematics-store/src/index.ts`

## Related

- [Storage](../architecture/storage.md)
- [Package: fleet-telematics-analytics](./fleet-telematics-analytics.md)
