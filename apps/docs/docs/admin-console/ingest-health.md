---
title: "Ingest health"
description: "Fleet health: which vehicles are reporting, which are silent."
sidebar_position: 5
---

# Ingest health

The page answers one question: is the data actually arriving. It reads `GET /v1/admin/fleet-health?days=7`, refreshes every 60 seconds, and has three parts.

The `Telemetry ingest` card shows the platform-wide state from the ingest plugin: `Data is arriving`, `Nothing is arriving` or `Not known yet`, with the last message time and the reporting, unclaimed and silent counts.

`Devices with no vehicle` lists reporting idents with no vehicle row: message count, last seen and top speed. Their data is stored but never processed, so there are no trips, events or scores for them. `Register` creates the vehicle and processing starts.

`Data freshness` lists vehicles worst first. Vehicles whose ident sent nothing in the window carry a `never` badge. The rest carry a relative time with a `success`, `warning` or `destructive` badge: fresh under an hour, stale up to 6 hours, overdue beyond that. A parked truck keeps reporting speed zero and looks fresh here. A dead tracker goes quiet and sinks to the top of the list.

## Using it

A customer reports a vehicle not moving on the map. Open this page and find the vehicle. If it is under `Devices with no vehicle`, register it. If it carries a `never` or overdue badge, the tracker stopped sending: check power, SIM and coverage. If it is fresh, the problem is downstream of ingest, not in it.

## Relation to monitoring

`GET /health/ingest` carries the same plugin status for load balancers and alerting, but it never changes the probe verdict: a silent fleet still answers healthy. This page is the per-vehicle view the probe does not give.

## Source files

- `apps/admin/src/components/health/HealthPage.tsx`
- `apps/admin/src/hooks/useFleetHealth.ts`
- `apps/backend/src/routes/admin/fleetHealth/index.ts`
- `apps/backend/src/services/fleetHealth/health.ts`
- `apps/backend/src/plugins/ingestHealth.ts`
- `apps/backend/src/plugins/healthCheck.ts`

## Related

- [Monitoring and health](../self-hosting/monitoring.md)
- [Telemetry ingestion and data flow](../architecture/telemetry-ingestion.md)
