---
title: "Reports"
description: "Build, preview, save, schedule and export reports."
sidebar_position: 11
---

# Reports

Reports answer questions across many vehicles at once. The page opens on a
catalogue of ready-made reports; the builder and your saved reports are one
click away.

![The reports catalogue: ready-made activity and safety reports](/img/screens/reports.webp)

## Pick a report

Browse the catalogue and open the report that matches your question. It
loads into the builder with its settings filled in and the controls folded
away, so the answer lands on screen first. Unfold the controls to adjust
it. Choosing to build your own starts from a blank builder instead.

## Build one

1. Pick the report type: objects (one row per vehicle) or events (one row
   per event).
2. Pick the period.
3. Pick the row grouping: vehicle, driver, day or a similar split.
4. Pick the metrics, such as distance, trips, fuel used or idle time.
5. Narrow with filters: vehicles, groups, event types or zones.

## Preview and export

Generate runs the report on screen. Export downloads it as a spreadsheet,
as a comma-separated file or as a document. Export needs a generated report
first; the buttons stay disabled until there is something to download.

## Save and schedule

Name the report to save it for later. A saved report can repeat on a
schedule: daily, weekly or monthly, at a chosen time of day. Weekly adds
the weekday, monthly adds the day of the month from 1 to 28. Times are in
UTC. Scheduled delivery sends mail, so it needs mail configured on the
server; without it, the schedule runs but nothing arrives.

## Source files

- `apps/frontend/src/app/dashboard/reports/page.tsx`
- `apps/frontend/src/app/dashboard/reports/components/`
- `apps/frontend/src/app/dashboard/reports/catalog.ts`
- `apps/frontend/src/app/dashboard/reports/components/schedule.ts`
- `apps/frontend/src/hooks/useReports.ts`
- `apps/frontend/src/hooks/useReportTemplates.ts`

## Related

- [KPI dashboard](./kpi-dashboard.md)
- [Trips and the logbook](./trips.md)
