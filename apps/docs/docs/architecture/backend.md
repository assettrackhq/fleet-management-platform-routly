---
title: "Backend"
description: "How the Fastify app is assembled: plugins, routes, services, timers and conventions."
sidebar_position: 2
---

# Backend

The backend is a Fastify 5 app. `buildApp` in `apps/backend/src/app.ts` creates the instance, `registerAppPlugins` wires cross-cutting concerns, `registerAppRoutes` mounts the API, and `index.ts` listens on `PORT` (default 3001) with graceful shutdown on `SIGINT` and `SIGTERM`.

## Boot sequence

`registerAppPlugins` in `apps/backend/src/plugins.ts` registers in this order:

1. `helmet` (without content security policy), compression, CORS from `CORS_ORIGIN`, multipart with a 500 KiB, one-file default that routes raise per request, static `/uploads/`, rate limit, request logger, metrics, error handler, response check.
2. `redisPlugin` with key prefix `routly:`, then the webhook buffer (inert unless `WEBHOOK_BUFFER_ENABLED=true`).
3. `prismaPlugin`, then the telemetry store plugin. The order matters: the Postgres telemetry backend stores points through `fastify.prisma`.
4. Domain plugins: ingest health, event and geofence config, analysis profiles, geocoding, webhooks, mailer (after Redis, for the shared send throttle), health check, report and retention schedulers, maintenance scheduler (after the mailer, because reminders send email).
5. Connectivity monitor, interval sweeper, the Better Auth handler at `/auth/*`, the session guard, and the tenant plugin last.

## Request pipeline

In order: helmet, compression (threshold 1024, `br`/`gzip`/`deflate`), CORS, multipart, rate limit, request logger, metrics, error handler, response check, auth guard, tenant. The auth guard sets `request.user`, `request.userId`, `request.organizationId` and `request.role`. The tenant layer turns them into `requireOrganizationId`, `requireAdmin`, `requireManager` and `requireSuperAdmin` guards.

## Routes

One folder per API area under `apps/backend/src/routes/`: `index.ts`, `schemas.ts`, `responses.ts` plus handlers. Routes declare request schemas for docs and response schemas via `responseSchemas().check`, which the `responseCheck` plugin verifies at runtime in every environment except production (override with `RESPONSE_CHECK=false`). Guards are pre-handlers: `requireTenant` answers 401 without an organisation, `requireAdmin` and `requireManager` answer 403 without the role.

## Route module convention

`routes/` is HTTP glue over `services/`, which sit over `lib/`. Imports point down only, and `pnpm boundaries` enforces it: `services/` and `lib/` never import `routes/`, and `lib/` never imports `services/` or `plugins/`.

A route module is a folder, `routes/<area>/`, even when it has one endpoint:

| File | Holds |
|------|-------|
| `index.ts` | Registers the operations, and any hook the whole area shares (tenant, role). |
| `schemas.ts` | Zod and request-documentation schemas. |
| `responses.ts` | Response schemas the operations share. |
| `<op>.ts` | One operation: parse the input, authorise, call `services/<area>/`, present the result. |

A handler holds no Prisma call. A query goes in `services/<area>/`, named for what it answers (`listGeofences`, `geofencesToCheck`), and a query that two handlers or a worker need lives there from the start. Access rules that decide what a caller may see (`canAccessGeofence`, the vehicle scope) sit beside the query, not in the handler, so a worker that asks the same question gets the same answer. Splitting an area into more files is fine; splitting it by prefix (`list*`, `event-types.read.ts`) means it wants a folder: `services/vehicles/list/` holds the list query for `routes/vehicles/list.ts`. Presentation (renaming relations, ISO dates) stays in the route.

References: `routes/geofences/` with `services/geofences/`, and `routes/vehicles/list.ts` with `services/vehicles/list/`. Ingestion follows the same split: `routes/webhook/` authenticates, parses and replies; `services/ingest/` runs the pipeline.

## Services and calculators

`apps/backend/src/services/` holds domain logic with no HTTP in it. The calculator pipeline (`services/calculators/pipeline.ts`, engine in `services/calculators/engine/`) runs on each ingested batch and writes trips, events and `Activity` interval rows. See [The interval engine](../concepts/interval-engine.md).

## Timers and workers

The timer plugins are `reportScheduler`, `retentionScheduler`, `maintenanceScheduler`, `intervalSweeper`, `connectivityMonitor` and the geocoding poller. The webhook buffer worker starts in `app.ts` only when the buffer plugin decorates the instance. See [Background jobs and timers](./background-jobs.md).

## Logging and errors

Pino logs at `LOG_LEVEL` (`info` in production, `debug` otherwise), pretty-printed outside production unless `LOG_PRETTY=false`. `REDACT_PATHS` in `lib/logger/redact.ts` censors secrets. The request id comes from `x-request-id` or a generated UUID, and error bodies carry it as `traceId`. Failures are RFC 7807 problem details; validation failures use `VALIDATION_ERROR` with per-field entries. The audit logger is `lib/logger/audit.ts`.

## Static files and uploads

`/uploads/` is served by `@fastify/static` with `setUploadHeaders`. Organisation logo upload writes there.

Maintenance record attachments (receipts, work orders) are private and never sit under `/uploads/`. `services/storage` writes them to `STORAGE_DIR`, default `<cwd>/storage` (`/app/storage` in the image, the `backend_storage` volume in both compose files), and they leave it only through `GET /v1/maintenance/records/:id/attachments/:attachmentId` after the record's vehicle check. Uploads are capped per request at 10 files of 10 MB, the type is read from the file's signature, and the stored extension follows that type rather than the client's file name. Deleting a record, a bulk delete or a vehicle cleanup removes the files after the database commit; a file that cannot be removed is logged and left, never a row pointing at nothing.

## Shutdown

`app.close()` runs `onClose` hooks last-in-first-out. The webhook worker hook is registered after Redis, so the worker stops before the Redis connection closes.

## Source files

- `apps/backend/src/routes/geofences/`, `apps/backend/src/services/geofences/`
- `apps/backend/src/app.ts`, `apps/backend/src/plugins.ts`, `apps/backend/src/routes.ts`, `apps/backend/src/index.ts`
- `apps/backend/src/plugins/`, `apps/backend/src/routes/`, `apps/backend/src/services/`, `apps/backend/src/lib/`
- `apps/backend/src/utils/httpErrors.ts`, `apps/backend/src/schemas/common.ts`
- `apps/backend/src/plugins/errorHandler.ts`, `apps/backend/src/plugins/responseCheck.ts`
- `apps/backend/package.json`

## Related

- [Background jobs and timers](./background-jobs.md)
- [Authentication and access control](./auth-and-rbac.md)
- [API conventions](../api/conventions.md)
- [Adding an endpoint](../development/adding-an-endpoint.md)
