---
title: "Package: fleet-telematics-engine"
description: "The telematics library Routly runs on: ingest adapters, calculators, scoring and telemetry storage, Apache-2.0."
sidebar_position: 8
---

# Package: fleet-telematics-engine

## Purpose

Messages in, facts out. The library turns raw GPS tracker messages into trips, idle time, speeding, harsh driving, fuel refuels and drains, geofence visits and driver scores, and stores telemetry on PostgreSQL or ClickHouse. It has no server, database connection or scheduler of its own: storage, configuration lookup and scheduling are ports that Routly implements with Prisma and Redis.

It lives in its own repository, [assettrackhq/fleet-telematics-engine](https://github.com/assettrackhq/fleet-telematics-engine), which also ships a standalone server for platforms that would rather call it over HTTP.

## Entry points

| Import | What it gives |
|---|---|
| `fleet-telematics-engine` | Ingest providers (flespi, Traccar, generic HTTP), sensors and calibration, the batch pipeline and calculators, the interval engine, profiles, scoring, geometry, the `TelemetryStore` contract and the ports |
| `fleet-telematics-engine/postgres` | `createPostgresTelemetryStore` |
| `fleet-telematics-engine/clickhouse` | `createClickhouseTelemetryStore`; needs `@clickhouse/client` |

Routly picks the PostgreSQL or ClickHouse store in `plugins/telemetry/`.

## Install

Until the package is on npm, `apps/backend/package.json` links a sibling checkout of the engine repository (`link:../../../fleet-telematics-engine/packages/fleet-telematics-engine`). Build it there with `pnpm build` before type-checking the backend. Docker and CI builds of the backend need the published package.

## Licence

Apache-2.0, so it can be used in closed products.

## Related

- [Storage](../architecture/storage.md)
- [The interval engine](../concepts/interval-engine.md)
