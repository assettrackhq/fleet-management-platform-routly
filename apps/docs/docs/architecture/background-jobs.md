---
title: "Background jobs and timers"
description: "Every scheduled or periodic task in the backend: what triggers it, what it does and how it avoids running twice."
sidebar_position: 11
---

# Background jobs and timers

## Overview table

| Job | File | Period | Lock | Env switch | When it stops |
|---|---|---|---|---|---|
| API job runner | `plugins/jobRunner.ts`, `services/jobs/` | 2 s poll, 2 at a time; sweep every 1 min | Guarded `UPDATE` claim in Postgres | `JOB_RUNNER` | Jobs queued through `/v1/jobs` stay `QUEUED` |
| Report scheduler | `plugins/reportScheduler.ts` | 5 min | Redis `SET NX`, memory fallback | SMTP config (delivery only) | Scheduled reports never run |
| Retention | `plugins/retentionScheduler.ts` | 1 h tick, ~daily | Redis key `routly:retention:prune`, 23 h | `RETENTION_ENABLED` | Tables grow without bound |
| Maintenance reminders | `plugins/maintenanceScheduler.ts` | 1 h tick, ~daily | Redis key `routly:maintenance:reminders`, 23 h | None | No service reminders |
| Interval sweeper | `plugins/intervalSweeper.ts` | 15 min | None (writes only what it closed) | None | Open intervals vanish with Redis TTL |
| Connectivity monitor | `plugins/connectivityMonitor.ts` | 1 min | None | None | Silent vehicles get no offline intervals |
| Webhook sweeper | `services/webhooks/WebhookSweeper.ts` | 30 s, 50 per tick | Redis `SET NX` per tick | `WEBHOOK_SWEEPER_ENABLED` | Failed deliveries never retry |
| Geocoding poller | `plugins/geocoding.ts` | 30 s, 5 trips per run | None | Enabled by default | Trip addresses stay empty |
| Webhook buffer worker | `services/webhookWorker.ts` | Stream-driven | Single-worker lock | `WEBHOOK_BUFFER_*` | Buffered ingest stalls (sync mode unaffected) |

## Locking across instances

The API job runner is the exception: it claims a row with an `UPDATE` guarded by `status = 'QUEUED'`, so any number of instances can poll without two running the same job. The other jobs each take a short Redis `SET NX` lock so two backend instances do not both run the same tick. Without Redis, the report and retention schedulers fall back to an in-memory lock (safe on one instance); the webhook sweeper runs unlocked. A failing tick logs and never takes the process down. Every timer is `unref`d and cleared in an `onClose` hook.

## Each job

- API job runner works through the `Job` table behind `/v1/jobs` (report generation and exports queued by an API client or agent), and a second timer fails jobs stuck `RUNNING` for 15 minutes and deletes jobs 24 hours after they finish. It is a poller over Postgres, not a queue: no priorities, no retries, and it shares the API's event loop. See [Connecting AI agents](../api/agents.md).
- Report scheduler runs due saved reports (`services/reports/runner.ts`) and emails them over the notification SMTP transport. Without SMTP, reports generate but are not delivered. See [Reports](../concepts/reports.md).
- Retention deletes only rules with a window, only by date, and only when `RETENTION_ENABLED=true`. The tick is hourly; the 23-hour lock makes it roughly daily. See [Data retention](../self-hosting/data-retention.md).
- Maintenance reminders collect due plans once a day and notify in-app, plus email where configured. There is no switch: nothing is deleted and nothing leaves the system unasked.
- Interval sweeper closes intervals left open when messages stop (decommissioned tracker, dead SIM), bounding the loss window before the 36-hour Redis state TTL drops them.
- Connectivity monitor opens offline intervals for silent vehicles every minute, backdated to the last message. See [The interval engine](../concepts/interval-engine.md).
- Webhook sweeper retries outgoing `PENDING`/`FAILED` deliveries whose `nextRetryAt` elapsed. See [Outgoing webhooks](../concepts/outgoing-webhooks.md).
- Geocoding poller reverse-geocodes recent trips first (Nominatim primary, Photon fallback), rate-limited with a cached geohash.

## Observing jobs

Each job logs on work done and on tick failure (`Report scheduler tick failed`, `Retention tick failed`, and equivalents). `/health/live` and `/health/ready` cover the process; `/health/ingest` covers data flow. Counters live in `plugins/metrics.ts`.

## Source files

- `apps/backend/src/plugins/jobRunner.ts`, `apps/backend/src/services/jobs/`
- `apps/backend/src/plugins/reportScheduler.ts`, `retentionScheduler.ts`, `maintenanceScheduler.ts`
- `apps/backend/src/plugins/intervalSweeper.ts`, `connectivityMonitor.ts`, `geocoding.ts`
- `apps/backend/src/services/reports/runner.ts`, `apps/backend/src/services/webhooks/WebhookSweeper.ts`
- `apps/backend/src/services/webhookWorker.ts`, `apps/backend/src/plugins/ingestHealth.ts`, `apps/backend/src/plugins/healthCheck.ts`

## Related

- [Backend](./backend.md)
- [The interval engine](../concepts/interval-engine.md)
- [Reports](../concepts/reports.md)
- [Data retention](../self-hosting/data-retention.md)
