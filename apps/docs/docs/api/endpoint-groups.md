---
title: "Endpoint groups"
description: "An index of API groups by OpenAPI tag with the backend folder behind each."
sidebar_position: 8
---

# Endpoint groups

## How to read this page

One bullet per tag used in `packages/sdk/openapi.json`, with the path prefix, the backend folder and a one-line purpose. Tags are documentation labels, not permissions: the guard lives on each route, so check [Roles and permissions](../reference/roles-and-permissions.md) for who may call what. An API key or OAuth token additionally needs the scope for the request, decided from its method and path rather than its tag; see [Connecting AI agents](./agents.md). Per-endpoint shapes are not listed here; explore them in `/docs` or in `packages/sdk/openapi.json`.

## Fleet and assets

- `vehicles` — `/v1/vehicles` — `routes/vehicles` — vehicle records, status and summary.
- `fleet` — `/v1/fleet/live` — `routes/fleet` — current state of every vehicle.
- `groups` — `/v1/groups` — `routes/groups` — the vehicle group tree.
- `drivers` — `/v1/drivers` — `routes/drivers` — drivers and their vehicle assignments.
- `tracker-presets` — `/v1/tracker-presets` — `routes/trackerPresets` — tracker defaults and previews.
- `event-config` — ``/v1/vehicles/{id}/event-config`` — per-vehicle event overrides.
- `activities` — `/v1/activities` — `routes/activities` — activity feed and summary.

## Movement and place

- `trips` — `/v1/trips` — `routes/trips` — the trip logbook, driver assignment and geocoding.
- `geofences` — `/v1/geofences` — `routes/geofences` — zones, groups and point checks.

## Events and alerting

- `events` — `/v1/events`, `/v1/event-types` — `routes/events` — detected events and their types.
- `alerts` — `/v1/alerts`, `/v1/event-actions` — `routes/alerts` — alerts and the event-type actions that raise them.
- `notifications` — `/v1/notifications` — `routes/notifications` — user notifications.
- `analysis-profiles` — `/v1/analysis-profiles`, `/v1/alert-settings` — `routes/analysis-profiles` — detection profiles and the override ladder.

## Analytics and reporting

- `fuel` — `/v1/fuel/*` — `routes/fuel` — fuel overview, events, timeseries and exports.
- `ecodriving` — `/v1/analytics/ecodriving` — `routes/analytics/ecodriving` — trip, vehicle, driver and fleet scores.
- `driving` — `/v1/analytics/driving/*` — `routes/analytics/driving` — driving-score summary, daily series and violations.
- `reports` — `/v1/reports/*` — `routes/reports` — report templates and generation.
- `jobs` — `/v1/jobs` — `routes/jobs` — report and export work queued as a background job, polled by id and read when finished. See [Connecting AI agents](./agents.md).
- `kpi` — `/v1/kpi-cards` — `routes/kpi-cards` — KPI cards and layouts.
- `maintenance` — `/v1/maintenance/*` — `routes/maintenance` — plans, records and completion.

## Users and tenancy

- `users` — `/v1/users/me` — `routes/users`, `routes/deviceTokens`, `routes/oauth` — profile, preferences, device tokens and the connected apps (`/v1/users/me/connected-apps`) a person has let act for them.
- `auth` — `/v1/auth/providers`, `/auth/*`, `/.well-known/oauth-*` — `routes/auth`, `routes/oauth` — public sign-in method list, the Better Auth mount and OAuth discovery for agents.
- `admin`, `api-keys`, `audit`, `branding`, `event-types`, `grants`, `health`, `organizations`, `partners`, `retention`, `settings` — `/v1/admin/*` — `routes/admin` — organisation administration: keys, audit, branding, event catalogue, grants, fleet health, organisations, partners, presets, retention and settings.

## Operations

- `monitoring` — `/v1`, `/health`, `/health/ready`, `/health/ingest` — the API index and the liveness, readiness and ingest probes.
- `webhook` — `/webhook/*` plus `/v1/admin/webhooks` — `routes/webhook`, `routes/admin/webhooks` — telemetry intake and outbound subscriptions.

## Untagged routes

None. `GET /auth/{*}` and `POST /auth/{*}` (the Better Auth handler mount) are tagged `auth`, and `GET /v1` (the API index returning name, version and docs path) is tagged `monitoring`. `scripts/check-openapi.mjs` fails the build when an operation uses an undeclared tag.

## Source files

- `packages/sdk/openapi.json`
- `apps/backend/src/routes.ts`
- `apps/backend/src/routes/`
- `packages/sdk/src/schema.ts`

## Related

- [API overview](./overview.md)
- [The OpenAPI contract](./contract.md)
