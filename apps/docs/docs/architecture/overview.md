---
title: "Architecture overview"
description: "The components of a Routly deployment and how data moves between them."
sidebar_position: 1
---

# Architecture overview

Routly is a fleet monitoring platform. Trackers send positions through a gateway, the backend stores them, and three clients read them back: the web app, the admin console and the mobile app.

## The pieces

| Component | What it does | Code or config |
|---|---|---|
| `nginx` | Reverse proxy. Serves `/` from the frontend and strips `/api/` to the backend | `deploy/docker/nginx/nginx.conf` |
| `frontend` | Static Vite build of the web app | `apps/frontend/` |
| `backend` | Fastify API on port 3001, `/v1/*` routes plus `/webhook/:provider` ingest | `apps/backend/src/` |
| `admin` | Static Vite build of the SUPER_ADMIN console, shipped separately | `apps/admin/`, `deploy/` |
| `mobile` | Expo app against the same API | `apps/mobile/` |
| `postgres` | Organisations, users, vehicles, trips, events, alerts, settings, audit | `apps/backend/prisma/schema.prisma` |
| `clickhouse` | Raw telemetry when `TELEMETRY_BACKEND=clickhouse`; behind a compose profile in dev | `deploy/docker/clickhouse/migrations/` |
| `redis` | Cache, calculator state, locks, webhook buffer, ingest timestamp | `apps/backend/src/plugins/redis/` |
| Observability | Prometheus, Loki, Promtail, Grafana, Alertmanager, postgres-exporter; profiles in dev, always on in prod | `deploy/docker-compose.yml`, `deploy/docker-compose.prod.yml` |

`deploy/docker-compose.yml` starts nginx, frontend, backend, postgres and redis. ClickHouse and the observability stack sit behind compose profiles. `deploy/docker-compose.prod.yml` runs everything, including ClickHouse, with published images.

## Two data paths

Inbound: tracker to gateway (Flespi, Traccar, generic HTTP) to `POST /webhook/:provider` to normaliser to telemetry store and calculators. Outbound: browsers, phones and API clients to `/v1/*` through nginx, which strips the `/api/` prefix.

```text
tracker -> gateway -> POST /webhook/:provider -> normalise -> store -> calculators
browser / phone / API client -> nginx /api/* -> backend /v1/* -> postgres / telemetry store
```

## What lives where

Fleet metadata, trips, events, alerts and intervals live in Postgres. Raw points live in Postgres or ClickHouse depending on `TELEMETRY_BACKEND`. Caches, calculator state, locks and the ingest buffer live in Redis. See [Storage](./storage.md).

## Deployment shapes

One host with `deploy/docker-compose.yml` is the default. The production compose uses published GHCR images and requires ClickHouse. The demo is a static frontend build on Cloudflare Pages (`apps/frontend/wrangler.toml`, `vite build --mode demo`). The admin console is a static bundle served by nginx beside the product. See [Self-hosting overview](../self-hosting/overview.md).

## Design choices worth knowing

- Sensor definitions are read at query time (`plugins/telemetry/openSensors.ts`).
- Tenant scoping runs on every query through `requireOrganizationId`.
- Ingest is at-least-once with idempotent storage (`ReplacingMergeTree`, `ON CONFLICT DO NOTHING`).
- Errors follow RFC 7807 (`plugins/errorHandler.ts`).
- The contract is generated from the routes; hand-written transports are checked against `packages/sdk/openapi.json` by `scripts/check-endpoints.mjs`.

## Source files

- `README.md`, `docs/deployment.md`
- `deploy/docker-compose.yml`, `deploy/docker-compose.prod.yml`, `deploy/docker/nginx/nginx.conf`
- `apps/backend/src/app.ts`, `apps/backend/src/plugins.ts`, `apps/backend/src/routes.ts`

## Related

- [Backend](./backend.md)
- [Telemetry ingestion and data flow](./telemetry-ingestion.md)
- [Storage](./storage.md)
- [Web app](./frontend.md)
- [Self-hosting overview](../self-hosting/overview.md)
