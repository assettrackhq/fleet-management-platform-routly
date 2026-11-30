---
title: "Reports"
description: "Report types, templates, saved reports, scheduling, delivery and export formats."
sidebar_position: 17
---

# Reports

Two report types exist. `OBJECTS` writes one row per vehicle, group, driver, or date with chosen metrics. `EVENTS` writes one row per event. `RowGroupBy` is `VEHICLE`, `VEHICLE_GROUP`, `DRIVER`, or `DATE`; events reports ignore grouping.

## Templates and saved reports

A `ReportTemplate` is a reusable definition: filters, columns, and schedule. A `SavedReport` is a run instance with its outcome. The web catalogue ships presets for common runs; applying one copies its definition into a new template.

## Scheduling

Schedules are plain strings, not cron: `daily:06:00`, `weekly:1:06:00` (ISO weekday, Monday is 1), `monthly:1:06:00` (day of month 1 to 28; later days do not exist everywhere). Times are UTC. Each run covers the period before it: a daily run covers yesterday. The runner takes a lock so two instances never run the same report twice.

## Delivery

Delivery is email through the same SMTP settings as notifications. A scheduled report without SMTP configured is generated but not sent; the run records the outcome either way.

## Export formats

| Format | Endpoint | Notes |
|---|---|---|
| CSV | generate and export routes | same columns as the run |
| Excel | export routes | same columns as CSV |
| PDF | pdf exporter | formatted for sharing |

## Limits

The maximum date range is 90 days (`MAX_DATE_RANGE_DAYS`). Longer ranges scan too much of the telemetry table, so split them.

## Source files

- `apps/backend/prisma/schema.prisma`: `ReportTemplate`, `SavedReport`, enums `ReportType`, `RowGroupBy`
- `apps/backend/src/services/reports/index.ts`: `generateObjectsReport`, `generateEventsReport`
- `apps/backend/src/services/reports/columns.ts`: available metrics and columns
- `apps/backend/src/services/reports/schedule.ts`: schedule strings and the period each run covers
- `apps/backend/src/services/reports/runner.ts`: due reports, lock, outcome
- `apps/backend/src/services/reports/delivery.ts`: email delivery
- `apps/backend/src/services/export/csv.ts`: CSV
- `apps/backend/src/services/export/excel.ts`: Excel
- `packages/shared/src/limits.ts`: `MAX_DATE_RANGE_DAYS`

## Related

- [KPI dashboards](./kpi-dashboards.md)
- [Reports](../user-guide/reports.md)
- [Configuration](../self-hosting/configuration.md)
- [Background jobs and timers](../architecture/background-jobs.md)
