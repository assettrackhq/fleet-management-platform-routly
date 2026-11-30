---
title: "Retention"
description: "See what each table keeps, what is expired and trigger a prune."
sidebar_position: 9
---

# Retention

Raw telemetry expires from ClickHouse after 7 days. Everything derived from it (trips, events, scores) lives in Postgres. The page shows both: a telemetry card with store, window and reason, and a per-table list.

## The table

Each row shows the table, its row count, the oldest row, the window (`kept` means forever) and how many rows are past the window. Windows include `AuditLog` at 90 days, `WebhookDelivery` at 30 days and `Notification` at 90 days. Events, trips, activities, geofence events and maintenance records are kept: every report and score is computed from them.

## Pruning

Pruning deletes only rules that carry a window, and only by date. The report runs always. The delete runs only when `RETENTION_ENABLED` is set on the server. When it is off, the page says so and shows no button. When it is on, `Delete what has expired` runs the prune and reports per-table deleted counts. Pressing it with pruning off answers `409 Pruning is off`.

The scheduler ticks hourly and holds a Redis lock for most of a day, so pruning runs about once a day without a cron parser. Prune once from this page at a quiet hour before switching the schedule on: the first run on an old database is one large statement per rule.

## Safety

There is no delete-everything path. A rule without a window is never touched, and tables that cascade from a listed row (deliveries with their alert, expenses with their trip) need no rule of their own.

## Source files

- `apps/admin/src/components/retention/RetentionPage.tsx`
- `apps/admin/src/hooks/useRetention.ts`
- `apps/backend/src/routes/admin/retention.ts`
- `apps/backend/src/services/retention.ts`
- `apps/backend/src/plugins/retentionScheduler.ts`

## Related

- [Data retention](../self-hosting/data-retention.md)
- [Audit trail](./audit.md)
