---
title: "Data retention"
description: "How long each kind of data is kept and how pruning is switched on."
sidebar_position: 12
---

# Data retention

## Retention table

Windows from `RETENTION_RULES` in `apps/backend/src/services/retention.ts`. `null` means kept for ever.

| Table | Window | Reason |
|---|---|---|
| `AuditLog` | 90 days | Quarterly security review |
| `WebhookDelivery` | 30 days | A delivery nobody chased in a month stays unchased |
| `Notification` | 90 days | Old alerts are history, not notices |
| `DeviceCommand` | 365 days | A year of who sent what to which vehicle |
| `Alert` | 365 days | A year of what was flagged |
| `CalculatorState` | 7 days | Redis forgets state after 36 hours; this only clears a stuck row |
| `Telemetry` | 90 days | Matches the ClickHouse TTL; fuel figures derive from these rows |
| `Event`, `Activity`, `TripDetail`, `MaintenanceRecord` | Kept | Reports and scores are computed from these |

ClickHouse enforces its own side: `routly.telemetry` and `routly.latest_position` carry a 90-day TTL in `deploy/docker/clickhouse/migrations/0001_baseline.sql`. Tables that cascade from a listed row (`AlertDelivery`, `TripExpense`) need no rule of their own.

## Partitions

`Event`, `AuditLog`, `Notification` and the Postgres `Telemetry` table are range-partitioned by time: monthly for the first three, daily for telemetry. Child partitions live in the `part` schema, which Prisma does not read, and each table has a `part.<table>_default` partition for rows dated outside every created range.

- On boot and on every hourly tick, whether or not pruning is on, the previous, current and next two periods are created. A row already in the default partition for a new range is moved into it.
- Pruning drops every partition that ended before the cutoff with `DROP TABLE`, so nothing is left to vacuum. Rows older than the cutoff in the partition the cutoff falls in, and in the default partition, are deleted by date, so the window stays exact.
- Alerts and notifications point at their event by `event_id` and `event_occurred_at` with no foreign key, and their rules run before the event rule.
- The report endpoint still counts what would go, from the rows.
- Primary keys include the partition column: `(id, timestamp)` on `event`, `(id, created_at)` on `audit_log` and `notification`.

## Turning pruning on

Pruning is off unless `RETENTION_ENABLED=true`. The report endpoint reads always; the delete runs only then. The scheduler ticks hourly behind a Redis lock held for 23 hours, so it prunes about once a day, by date only, one unbatched `deleteMany` per rule. On a database that has collected for a year, prune once from the admin endpoint at a quiet hour before switching the flag on.

The admin console's retention view shows the same report: per table, row count, oldest row, the window, and how many rows a prune would remove right now. The manual prune button calls the same `prune` the scheduler calls, so a quiet-hour run there is representative of what the nightly run will do.

## What it means for features

Fuel periods and track playback read raw telemetry, so they reach back only as far as the 90-day window. Trips, events, activities and geofence visits are derived at ingest and live in Postgres, so they survive it.

## Changing windows

The Postgres windows are code constants in `retention.ts`: change the number, redeploy. The ClickHouse TTLs live in the schema: change them before first start, or ship a migration under `deploy/docker/clickhouse/migrations/` for an existing install. Never change one backend's window without the other; the two telemetry stores answer the same questions over the same history.

## Source files

- `apps/backend/src/services/retention.ts`
- `apps/backend/src/plugins/retentionScheduler.ts`
- `apps/backend/src/routes/admin/retention.ts`
- `deploy/docker/clickhouse/migrations/0001_baseline.sql`
- `deploy/docker-compose.prod.yml`
- `apps/admin/src/components/retention/RetentionPage.tsx`

## Related

- [Storage](../architecture/storage.md)
- [Retention](../admin-console/retention.md)
- [Audit trail](../concepts/audit-trail.md)
