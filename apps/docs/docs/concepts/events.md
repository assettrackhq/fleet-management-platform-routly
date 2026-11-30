---
title: "Events and event types"
description: "The event vocabulary: categories, event types, trigger types, per-vehicle overrides and how events are produced."
sidebar_position: 8
---

# Events and event types

An event is a timestamped fact about a vehicle: speeding, harsh braking, a fuel drain, a geofence entry, a trip. An `Event` row holds the vehicle, the type, the timestamp, severity, position, and metrics. Events are immutable: later corrections arrive as new rows or as interval recomputation, not edits.

## Categories and types

The reference seed installs five categories and fourteen types:

| Category | Types |
|---|---|
| `trips` | `trip`, `parking`, `stop` |
| `violations` | `speeding`, `harsh_acceleration`, `harsh_braking`, `harsh_cornering` |
| `fuel` | `fuel_fill`, `fuel_drain`, `low_fuel` |
| `engine` | `engine_hours`, `idle` |
| `geofences` | `geofence_enter`, `geofence_exit` |

Types owned by calculators are marked in shared code (`isCalculatorOwnedSlug`) and cannot be edited or deleted; their parameters come from the calculator, not from type configuration. These are `trip`, `idle`, `speeding`, `harsh_acceleration`, `harsh_braking`, `harsh_cornering`, `fuel_fill`, `fuel_drain`, `geofence_enter` and `geofence_exit`: the trigger engine never fires them, so each occurrence is stored once, by its calculator.

## Trigger types

`TriggerType` has eight values, each with an evaluator:

| Trigger | Evaluates |
|---|---|
| `THRESHOLD` | a channel crossing a value |
| `RANGE` | a channel inside or outside a band |
| `DURATION` | a condition persisting for a time |
| `GEOFENCE` | entering, exiting, or dwelling in a zone |
| `SENSOR_VALUE` | a named sensor against a value |
| `SENSOR_LEAP` | a sudden jump in a sensor |
| `DIGITAL_INPUT` | a digital line changing state |
| `EXPRESSION` | a custom expression (see expressions page) |

`TriggerEvaluator` dispatches by trigger type to the matching evaluator.

## Ownership and domains

Every type belongs to a fixed domain: General, Trips, Fuel, Eco-driving, Maintenance or Geofences. The domain decides which section of the product shows its events. System types are shared by every organisation and read-only apart from each organisation's own display settings; a custom type belongs to the organisation that created it and is invisible to the others. Thresholds for a whole fleet are set in the alert settings.

## Severity

`Severity` is `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`. Severity is copied onto the event at creation, so retuning a type does not rewrite history. Alerts can override severity per rule; display colours and the alerts panel sort by it.

## Customising the vocabulary

Admin routes create, edit, and delete non-calculator types. Appearance (colour and icon) is resolved in `apps/frontend/src/lib/eventAppearance.ts`. The reference vocabulary is installed by `db:seed:reference` and is idempotent: rerun it after each upgrade to pick up new types without touching custom ones.

## Source files

- `apps/backend/prisma/schema.prisma`: `Event`, `EventTypeConfig`, enums `EventDomain`, `TriggerType`, `Severity`
- `apps/backend/src/services/events/EventConfigService.ts`: loads and caches configuration
- `apps/backend/src/services/events/TriggerEvaluator.ts`: dispatches by trigger type
- `apps/backend/src/services/events/evaluators/`: threshold, duration, geofence, sensor, expression
- `apps/backend/src/routes/admin/event-types/index.ts`: type administration
- `apps/backend/prisma/seed-reference.ts`: reference vocabulary installed by `db:seed:reference`
- `apps/backend/prisma/seed/eventCategories.ts`: event types with triggers, by domain

## Related

- [Alerts, rules and notifications](./alerts-and-notifications.md)
- [Expressions](./expressions.md)
- [Event types and categories](../user-guide/event-types-and-categories.md)
- [Reference event types](../reference/event-types.md)
