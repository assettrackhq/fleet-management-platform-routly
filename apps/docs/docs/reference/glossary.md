---
title: "Glossary"
description: "Short definitions of the terms used across the docs and the product."
sidebar_position: 7
---

# Glossary

One sentence per term. Each term is defined once, here; pages that use one link back to this row.

| Term | Definition | See |
|---|---|---|
| API key | A machine credential capped at the role of whoever created it and limited to the scopes it was given. | [API keys](../concepts/api-keys.md) |
| Accumulator | A running total that survives restarts, stored as `raw + offset`: metres for the odometer, seconds for engine hours. | [Odometer and engine hours](../concepts/odometer-and-engine-hours.md) |
| Activity | A time-bounded thing derived from telemetry: a trip, a speeding stretch, an idle period, a geofence visit. | [The interval engine](../concepts/interval-engine.md) |
| Alert | One raised incident, shared by the whole fleet and acknowledged for everyone. | [Alerts, rules and notifications](../concepts/alerts-and-notifications.md) |
| Alert rule | What happens once something is detected: which event type, for which vehicles, over which channels, and how often. | [Alerts, rules and notifications](../concepts/alerts-and-notifications.md) |
| Analysis profile | One rung of overrides over the shipped analysis defaults, at system, organisation, group or vehicle level. | [Analysis profiles and the override ladder](../concepts/analysis-profiles.md) |
| Asset | Anything tracked: a `Vehicle` row, powered or not. | [Assets and asset classes](../concepts/assets-and-asset-classes.md) |
| Asset class | `POWERED` or `UNPOWERED`. It decides the status vocabulary: only a powered asset can idle, and a container rests instead of parking. | [Assets and asset classes](../concepts/assets-and-asset-classes.md) |
| Calculator | An interval-engine document, keyed by slug, that produces intervals of one kind. | [The interval engine](../concepts/interval-engine.md) |
| Calibration | An operator-declared correction to an accumulator, added as an offset without rewriting history. | [Sensors: definitions, mappings and calibration](../concepts/sensors.md) |
| Contract | The OpenAPI spec in `packages/sdk/openapi.json` that every client derives from. | [The OpenAPI contract](../api/contract.md) |
| Counter | The derived metric payload carried on an activity: distance, duration, speeds, route. | [The interval engine](../concepts/interval-engine.md) |
| Dead letter | A delivery that exhausted its retries and is kept for inspection instead of retried. | [Outgoing webhooks](../concepts/outgoing-webhooks.md) |
| Delivery | One recorded attempt down one channel, with its status and error. | [Alerts, rules and notifications](../concepts/alerts-and-notifications.md) |
| Demo mode | The app running on seeded mock data with no backend (`VITE_DEMO`, `EXPO_PUBLIC_DEMO`). | [Demo mode](../getting-started/demo-mode.md) |
| Device command | An instruction sent from Routly out to a tracker. `SENT` means the gateway accepted it, not that the device obeyed. | [Device commands](../concepts/device-commands.md) |
| Driver assignment | Who drove a vehicle, from `startedAt` until `endedAt` (null while current). | [Drivers and assignments](../concepts/drivers.md) |
| Driving Score | The 0 to 100 share of distance driven without violations, per vehicle, driver, fleet or trip, with levels Excellent to Poor. | [Driving Score and Efficiency](../concepts/driving-score.md) |
| Dwell | Time spent inside a geofence; short and long stays raise minimum and maximum dwell alerts. | [Geofences](../concepts/geofences.md) |
| Efficiency (eco score) | The per-trip economy score from fuel, idling, harsh events, speeding and RPM, stored on the trip-end event. | [Driving Score and Efficiency](../concepts/driving-score.md) |
| Event | An immutable point that something happened: type, timestamp, position and data. | [Events and event types](../concepts/events.md) |
| Event type | A detection rule: trigger type, parameters, severity and domain. | [Events and event types](../concepts/events.md) |
| Expression | A custom trigger written as a formula, evaluated by the expression evaluator. | [Expressions](../concepts/expressions.md) |
| Gateway | The provider endpoint Routly exchanges telemetry and commands with. | [Telemetry providers](../architecture/telemetry-providers.md) |
| Geofence | A zone, polygon or circle, with enter, exit and dwell alerts. | [Geofences](../concepts/geofences.md) |
| Grant | A per-vehicle or per-group access row that lets a `USER` see that resource. | [Access: users and grants](../user-guide/access-grants.md) |
| Ident | The key telemetry is joined on: the device identifier a vehicle points at. | [Trackers and telemetry parameters](../concepts/trackers-and-telemetry.md) |
| Interval | The design-spec word for an activity; the two are the same object. | [The interval engine](../concepts/interval-engine.md) |
| KPI card | An organisation-owned dashboard card definition; each person arranges their own copy. | [KPI dashboards](../concepts/kpi-dashboards.md) |
| Ladder | Override resolution from `SYSTEM` to `VEHICLE`: the nearest set level wins. | [Analysis profiles and the override ladder](../concepts/analysis-profiles.md) |
| Module | A product area an admin can switch off for the fleet, such as fuel or reports. | [Modules, settings and branding](../concepts/modules-and-settings.md) |
| Normalised message | A provider payload converted to the canonical telemetry row shape. | [Telemetry ingestion and data flow](../architecture/telemetry-ingestion.md) |
| Notification | A per-user inbox row about something that happened. | [Alerts, rules and notifications](../concepts/alerts-and-notifications.md) |
| Organisation | A tenant: the boundary every query and grant stays inside. | [Multi-tenancy: organisations and partners](../architecture/multi-tenancy.md) |
| Partition | What an interval is about, for calculators that track several at once: the geofence of a visit, the trailer of a haul. | [The interval engine](../concepts/interval-engine.md) |
| Partner | A reseller in the distribution chain, arranged as a parent-child tree. | [Multi-tenancy: organisations and partners](../architecture/multi-tenancy.md) |
| Provider | A telemetry source: Flespi, Traccar or a generic HTTP gateway. | [Telemetry providers](../architecture/telemetry-providers.md) |
| Reference vocabulary | The seeded system event types the engine reads to know what it may emit. | [Reference event types](./event-types.md) |
| Retention | Opt-in deletion of old rows, off unless `RETENTION_ENABLED=true`. | [Data retention](../self-hosting/data-retention.md) |
| SUPER_ADMIN | The cross-organisation role that operates the admin console. | [Roles and permissions](./roles-and-permissions.md) |
| Saved report | A named report with its config, schedule string and recipients. | [Reports](../concepts/reports.md) |
| Scope | The ladder level an override was set at: `SYSTEM`, `ORGANIZATION`, `GROUP` or `VEHICLE`. | [Analysis profiles and the override ladder](../concepts/analysis-profiles.md) |
| Selector | The vehicle, group and geofence lists that decide whether a rule matches. | [The interval engine](../concepts/interval-engine.md) |
| Sensor | A named telemetry channel, physical or derived. | [Sensors: definitions, mappings and calibration](../concepts/sensors.md) |
| Sensor mapping | The document connecting a tracker family's parameter names to sensor names, per family with per-fleet overrides. | [Sensors: definitions, mappings and calibration](../concepts/sensors.md) |
| Sweeper | A background timer that retries pending deliveries and reaps finished ones. | [Background jobs and timers](../architecture/background-jobs.md) |
| TTL | How long rows live: a ClickHouse table setting and the retention windows that prune Postgres. | [Storage](../architecture/storage.md) |
| Tracker | The physical device that sends telemetry. | [Trackers and telemetry parameters](../concepts/trackers-and-telemetry.md) |
| Tracker preset | The system sensor mapping for one tracker family, editable by a super admin. | [Trackers and telemetry parameters](../concepts/trackers-and-telemetry.md) |
| Trigger | The detection logic kind (`THRESHOLD`, `DURATION`, `GEOFENCE` and others) with its parameters. | [Events and event types](../concepts/events.md) |
| Trip | A movement interval with distance, duration, speeds and addresses. | [Trips](../concepts/trips.md) |
| Virtual sensor | A channel defined by mapping or expression rather than by a wired input. | [Sensors: definitions, mappings and calibration](../concepts/sensors.md) |
| Webhook buffer | The opt-in Redis stream that decouples webhook receipt from processing. | [Telemetry ingestion and data flow](../architecture/telemetry-ingestion.md) |

## Source files

- `packages/shared/src/telemetry.ts`
- `apps/backend/prisma/schema.prisma`
- `apps/frontend/src/i18n/locales/en/`
- [`fleet-telematics-engine/src/analytics/calculators/engine/schema.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/calculators/engine/schema.ts)

## Related

- [Assets and asset classes](../concepts/assets-and-asset-classes.md)
