---
title: "Reference event types"
description: "The reference vocabulary: categories, event types, triggers and default severities installed by the seed."
sidebar_position: 5
---

# Reference event types

The reference vocabulary is the detection language the product ships with: nineteen event types, each in one of six domains (General, Trips, Fuel, Eco-driving, Maintenance, Geofences), installed by `pnpm db:seed:reference`. Every row is upserted by its `slug`, so the seed is safe to run twice and against production, and it touches nothing an operator created. All seeded rows are system rows (`isSystem: true`). Fleet-wide thresholds are tuned in the alert settings.

## Types by domain

The *Trigger* column is the seeded `triggerType` and `triggerConfig`. Rows marked **calculator** are calculator-owned (see below): they keep a config, but the trigger engine never fires them. Rows marked **state** are the live vehicle states (see below).

| Domain | Type slug | Name | Trigger | Default severity |
|---|---|---|---|---|
| General | `moving` | Moving | **state**; `THRESHOLD` with an empty config | `LOW` |
| General | `idling` | Idling | **state**; `THRESHOLD` with an empty config | `LOW` |
| General | `parked` | Parked | **state**; `THRESHOLD` with an empty config | `LOW` |
| General | `offline` | Offline | **state**; `THRESHOLD` with an empty config | `LOW` |
| General | `in-geofence` | In geofence | **state**; `GEOFENCE` with an empty config | `LOW` |
| Trips | `trip` | Trip | **calculator**; `DURATION`: `movement` `eq` 1, min 60 s | `LOW` |
| Trips | `parking` | Parking | `DURATION`: `ignition` `eq` 0, min 300 s | `LOW` |
| Trips | `stop` | Stop | `DURATION`: `speed` `eq` 0, 60–300 s | `LOW` |
| Eco-driving | `speeding` | Speeding | **calculator**; `THRESHOLD`: `speed` `gt` 90 km/h, plus `minDuration` 5 s read by the speed calculator | `HIGH` |
| Eco-driving | `harsh_acceleration` | Harsh acceleration | **calculator**; `THRESHOLD`: `acceleration` `gt` 2.5 m/s² (the calculator's threshold) | `MEDIUM` |
| Eco-driving | `harsh_braking` | Harsh braking | **calculator**; `THRESHOLD`: `deceleration` `gt` 3.0 m/s² (the calculator's threshold) | `MEDIUM` |
| Eco-driving | `harsh_cornering` | Harsh cornering | **calculator**; `THRESHOLD`: `lateral_acceleration` `gt` 2.0 m/s² (the calculator's threshold) | `MEDIUM` |
| Fuel | `fuel_fill` | Refuel | **calculator**; `SENSOR_LEAP`: `fuel_level` `increase` by 10 within 300 s (unread) | `LOW` |
| Fuel | `fuel_drain` | Fuel drain | **calculator**; `SENSOR_LEAP`: `fuel_level` `decrease` by 10 within 300 s (unread) | `LOW` |
| Fuel | `low_fuel` | Low fuel level | `THRESHOLD`: `fuel_level` `lt` 15 % | `LOW` |
| General | `engine_hours` | Engine hours | `DURATION`: `ignition` `eq` 1, min 0 s | `LOW` |
| General | `idle` | Idle | **calculator**; `DURATION`: `movement` `eq` 0, plus `minDuration` 300 s read by the idle calculator, which also needs ignition on and counts under 5 km/h as not moving | `LOW` |
| Geofences | `geofence_enter` | Geofence entry | **calculator**; `GEOFENCE` with an empty config: entry into any zone with entry alerts on | `LOW` |
| Geofences | `geofence_exit` | Geofence exit | **calculator**; `GEOFENCE` with an empty config: exit from any zone with exit alerts on | `LOW` |

### Vehicle states

The `system-states` category (*Vehicle states*) holds the built-in live states `moving`, `idling`, `parked`, `offline` and `in-geofence`. They are `STATEFUL` rows derived from the vehicle's live status and geofence membership for the map and unit list, not from a trigger: their configs are empty and their triggers are locked. Reseeding restores the trigger but keeps the name, description and display an operator edited.

### Calculator-owned types

`trip`, `idle`, `speeding`, `geofence_enter`, `geofence_exit`, `harsh_acceleration`, `harsh_braking`, `harsh_cornering`, `fuel_fill` and `fuel_drain` are listed in `EVENT_TYPES_OWNED_BY_CALCULATORS` (`packages/shared/src/types/events.ts`, checked with `isCalculatorOwnedSlug`). A calculator writes their events; their rows hold thresholds and display settings but never fire on their own, so each occurrence is stored once.

`geofence_enter` and `geofence_exit` watch no zone of their own: the geofence calculator writes them, and the zone's own *Alert on enter* / *Alert on exit* settings decide which crossings count. To watch a single zone with its own severity or minimum dwell, create a custom `GEOFENCE` type and pick the zone.

The three harsh types are derived by the harsh calculator from consecutive speed and heading readings. Their rows keep a `THRESHOLD` trigger only for its `value`, which the calculator uses as its threshold; the trigger never fires on its own, so a tracker parameter named `acceleration` does not record a second event. To react to a tracker's own accelerometer, create a custom `THRESHOLD` type on that parameter.

`speeding` works the same way: the speed calculator reads `value` and the extra `minDuration` key from the row. `minDuration` is not part of the `THRESHOLD` shape, so a custom `THRESHOLD` type cannot use it; use a `DURATION` trigger to require a condition to hold.

`fuel_fill` and `fuel_drain` are recorded by the fuel calculator with the unit's fuel module (*Settings → Fuel*, or the unit's properties). Their rows keep the seeded `SENSOR_LEAP` config, but nothing reads it and it never fires.

`RANGE`, `SENSOR_VALUE`, `DIGITAL_INPUT` and `EXPRESSION` are valid trigger types but have no seeded type; they exist for operator-created types.

## Trigger configuration

Each trigger type has one config shape, declared in `packages/shared/src/types/triggerConfig.ts` (`TRIGGER_CONFIG_SCHEMAS`). The API validates writes against it, the ingest evaluators read it and Event setup edits it. Parsing fills in defaults and drops unknown keys.

**Fields.** A field is a built-in name (`speed`, `fuel_level` or `fuelLevel`, `ignition`, `movement`, `altitude`, `satellites`, `hdop`, `gsmSignal`, `batteryVoltage`, `externalVoltage`, `mileage`) or the name of a raw telemetry parameter. On/off fields such as `ignition` and `movement` compare as 1 or 0.

**Operators.** Comparisons use word operators: `gt` (`>`), `gte` (`>=`), `lt` (`<`), `lte` (`<=`), `eq` (`=`), `ne` (`!=`). Symbolic operators such as `>` are not accepted.

**Units.** Values are in the field's own unit (km/h for `speed`, percent for `fuel_level`). Durations and intervals are whole seconds. `unit` keys are for display only and change no comparison.

### `THRESHOLD`

Fires while a field compares true against a value.

| Key | Type | Required | Meaning |
|---|---|---|---|
| `field` | string | yes | Telemetry field to compare. |
| `operator` | `gt` \| `gte` \| `lt` \| `lte` \| `eq` \| `ne` | yes | Comparison. |
| `value` | number | yes | Value the field is compared against. |
| `unit` | string | no | Unit of the value, for display. |

```json
{ "field": "fuel_level", "operator": "lt", "value": 15, "unit": "%" }
```

### `RANGE`

Fires while a field is inside, or outside, a band. Both bounds are inclusive.

| Key | Type | Required | Meaning |
|---|---|---|---|
| `field` | string | yes | Telemetry field to test. |
| `min` | number | no | Lower bound; open when omitted. |
| `max` | number | no | Upper bound; open when omitted. |
| `inRange` | boolean | no, default `true` | `true` fires inside the range, `false` outside. |
| `unit` | string | no | Unit of the bounds, for display. |

```json
{ "field": "externalVoltage", "min": 11.5, "max": 14.8, "inRange": false, "unit": "V" }
```

### `DURATION`

Fires once per period in which a condition holds continuously for at least `minDuration`.

| Key | Type | Required | Meaning |
|---|---|---|---|
| `condition` | object `{ field, operator, value }` | yes | Condition that must hold; same keys as `THRESHOLD`, without `unit`. |
| `minDuration` | integer ≥ 0, seconds | yes | Time the condition must hold before firing; `0` fires on the first matching message. |
| `maxDuration` | integer > 0, seconds | no | Past this the period no longer fires; unlimited when omitted. |

```json
{ "condition": { "field": "speed", "operator": "eq", "value": 0 }, "minDuration": 60, "maxDuration": 300 }
```

### `GEOFENCE`

Fires on one zone's side.

| Key | Type | Required | Meaning |
|---|---|---|---|
| `geofenceId` | string | yes | Id of the geofence to watch. |
| `mode` | `inside` \| `outside` | yes | Fire on entering (`inside`) or leaving (`outside`). |
| `minDwell` | integer ≥ 0, seconds | no | Time the vehicle must stay on that side before firing. |

```json
{ "geofenceId": "clx0geofence0depot", "mode": "inside", "minDwell": 600 }
```

### `SENSOR_VALUE`

Fires while a sensor reading compares true against a value.

| Key | Type | Required | Meaning |
|---|---|---|---|
| `sensor` | string | yes | Telemetry field the reading comes from. |
| `operator` | `gt` \| `gte` \| `lt` \| `lte` \| `eq` \| `ne` | yes | Comparison. |
| `value` | number | yes | Value the reading is compared against. |

```json
{ "sensor": "io_72", "operator": "gte", "value": 8 }
```

### `SENSOR_LEAP`

Fires on a jump between two messages.

| Key | Type | Required | Meaning |
|---|---|---|---|
| `sensor` | string | yes | Telemetry field the readings come from. |
| `direction` | `increase` \| `decrease` \| `both` | no, default `both` | Which jump direction fires. |
| `minChange` | number > 0 | yes | Smallest change that counts, in the field's unit. |
| `maxInterval` | integer > 0, seconds | no | Time within which the change must happen; unlimited when omitted. |

```json
{ "sensor": "fuel_level", "direction": "decrease", "minChange": 10, "maxInterval": 300 }
```

### `DIGITAL_INPUT`

Fires on one bit of the `din` digital input bitmask.

| Key | Type | Required | Meaning |
|---|---|---|---|
| `inputNumber` | integer 0–31 | yes | Bit of `din` to read. |
| `triggerOn` | `on` \| `off` \| `change` | no, default `on` | Fire while the input is on, while it is off, or when it changes. |

```json
{ "inputNumber": 2, "triggerOn": "change" }
```

### `EXPRESSION`

Fires while a boolean expression over telemetry fields is true; the syntax is on [Expressions](../concepts/expressions.md).

| Key | Type | Required | Meaning |
|---|---|---|---|
| `expression` | string | yes | Boolean expression. |
| `variables` | object, name → field | no | Maps the names the expression uses to the fields they read. When given, a name outside it reads nothing; when omitted, each name reads the field of that name. |

```json
{ "expression": "rpm > 2500 && speed < 5", "variables": { "rpm": "io_85", "speed": "speed" } }
```

## Customising

System types cannot be edited in place: change thresholds for the fleet in the alert settings, or create a custom type for the organisation. Detection (whether a type fires) is tuned separately from delivery (who is told); delivery is configured with alert rules. See the admin screens under Setup.

## Source files

- `apps/backend/prisma/seed-reference.ts`
- `apps/backend/prisma/seed/eventCategories.ts`
- `apps/backend/src/services/events/evaluators/`
- `packages/shared/src/types/eventConfig.ts`
- `packages/shared/src/types/triggerConfig.ts`
- `packages/shared/src/types/events.ts`

## Related

- [Events and event types](../concepts/events.md)
- [Event types and categories](../user-guide/event-types-and-categories.md)
- [Alert rules](../user-guide/alert-rules.md)
