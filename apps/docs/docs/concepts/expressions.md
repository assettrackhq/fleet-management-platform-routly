---
title: "Expressions"
description: "The small expression language used for selectors, virtual sensors and event triggers."
sidebar_position: 4
---

# Expressions

Expressions are a small language for conditions over telemetry. Admins write them; the backend compiles them with `compile` and validates them at save time with `expressionSchema`. They appear in three places: calculator selectors, virtual sensor definitions, and `EXPRESSION` event triggers.

## Syntax

| Element | Form |
|---|---|
| Comparison, logic, arithmetic | `>`, `<`, `>=`, `<=`, `==`, `!=`, `&&`, `\|\|`, `!`, `+`, `-`, `*`, `/` |
| Sensor reference | `$fuelLevel`, `$doorFront`, `$ignition` |
| Previous value | `previous($sensor)` |
| Bare identifiers | raw parameter names, in the mapping context and in `EXPRESSION` event triggers (where `variables` can map them to fields) |
| Literals | numbers, strings, `true`, `false`, `null` |
| Functions | `if`, `not`, `abs`, `round`, `min`, `max`, `distance`, `mileage`, `hex`, `json` |

`distance` takes `[lat1, lon1, lat2, lon2]`. `hex` and `json` decode raw payloads in the mapping context.

## Semantics

Null propagates. A sensor a device stopped reporting makes the expression evaluate to null rather than raising an error, and a null condition reads as false on the ingest path. There is no `eval`: only host-provided functions are reachable, which is why expressions are safe to run per message.

## Examples

From the expression tests:

```ts
// Moving with ignition on
$ignition == true && $speed > 3

// Door open while moving
$doorFront == true && $speed > 3

// Temperature out of range
$tempC < 2 || $tempC > 8
```

## Errors

A parse failure raises `ExpressionError`. The API returns the error with the position and reason; the UI shows it on the field that was saved. Fix the syntax and save again; nothing is stored until the expression compiles.

## Source files

- `apps/backend/src/services/expressions/tokenize.ts`: tokens
- `apps/backend/src/services/expressions/parse.ts`: grammar and `ExpressionError`
- `apps/backend/src/services/expressions/evaluate.ts`: tree walker, null propagation, `EvalContext`
- `apps/backend/src/services/expressions/contexts.ts`: selector and mapping contexts, built-in functions
- `apps/backend/src/services/expressions/index.ts`: `compile`, `expressionSchema`
- `apps/backend/src/services/events/evaluators/expression.ts`: `EXPRESSION` trigger type

## Related

- [Sensors: definitions, mappings and calibration](./sensors.md)
- [The interval engine](./interval-engine.md)
- [Events and event types](./events.md)
