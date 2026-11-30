---
title: "Device commands"
description: "Sending commands (engine stop, outputs, reboot) to trackers and the safety rule that guards them."
sidebar_position: 19
---

# Device commands

A device command travels the other way: from Routly out to a tracker. `DeviceCommandService` queues it, hands it to the gateway sender, and records the outcome. `SENT` means the gateway accepted it, never that the device obeyed it: a tracker in a basement receives the command when it next connects, and nothing here can see that moment.

## Command types

`DeviceCommandType` has seven values:

| Type | Payload |
|---|---|
| `ENGINE_STOP` | none; cuts the engine relay |
| `ENGINE_RESUME` | none; restores it |
| `OUTPUT_ON` | `payload.index`: which output |
| `OUTPUT_OFF` | `payload.index`: which output |
| `REQUEST_POSITION` | none; asks for a fix now |
| `REBOOT` | none |
| `CUSTOM` | `payload.text`: raw text to the tracker |

Payloads validate per type at the route.

## Capabilities per gateway

Each provider maps these onto its own vocabulary, and a provider that cannot carry one says so rather than sending something approximate. `` `GET /v1/commands/capabilities` `` reports what the current gateway supports. Commands stay off until gateway credentials are set: Traccar over REST (`TRACCAR_URL`, `TRACCAR_API_TOKEN`), Flespi custom only (`FLESPI_TOKEN`), generic HTTP via `GENERIC_COMMAND_URL`.

## Safety rule

`ENGINE_STOP` is refused above 5 km/h (`MAX_IMMOBILISE_SPEED_KMH`) or when the last reading is older than five minutes (`MAX_READING_AGE_MS`). A stale reading reads as unknown: the vehicle may be moving. The refusal names the reason (speed or age). Rebooting and position requests carry no such guard: rebooting a tracker cannot hurt anybody at speed.

## Who may send

Cutting an engine is the most serious thing this product can do. Sending a command requires `MANAGER` or above, and `ENGINE_STOP`, `REBOOT` and `CUSTOM` require `ADMIN`. Every send writes a `device.command.sent` audit row. Failed commands keep their rows: "nothing in the log" is the wrong answer to who did it.

An API key or OAuth token passes a third gate, its scopes. Any command needs `write` and `commands`. The control commands (`ENGINE_STOP`, `ENGINE_RESUME`, `OUTPUT_ON`, `OUTPUT_OFF`, `REBOOT`, `CUSTOM`) need `commands:control`, which only an `ADMIN` key can hold and OAuth never offers, plus an `Idempotency-Key` header: a retry after a timeout must not send a second engine cut. Without the header the request answers `400`. `REQUEST_POSITION` needs only `commands`. See [Connecting AI agents](../api/agents.md).

## Status tracking

`DeviceCommandStatus` is `PENDING` (written, not yet handed to the gateway), `SENT` (the gateway queued it), `EXECUTED` (the device ran it; its reply is in `response`, the time in `executedAt`), `FAILED` (with the gateway error, or the device's refusal, in `error`), `EXPIRED` or `CANCELLED`. `providerRef` holds the gateway's own id for the queued command when it returns one.

## Command templates

Raw device text means different things on different trackers, so saved commands are scoped to a tracker family (`DeviceType.protocol`, the same key sensor mappings use). `POST /v1/vehicles/{id}/command-templates` saves a command from a vehicle and records that vehicle's family in `CommandTemplate.trackerType`; `GET /v1/vehicles/{id}/command-templates` returns the templates of the vehicle's family plus any with no family; `DELETE /v1/command-templates/{id}` removes one. Saving follows the sending rules: `ENGINE_STOP`, `REBOOT` and `CUSTOM` need `ADMIN`.

In the Device tab, ticking *Save as template* beside a custom command saves it after it is sent. A template is one click afterwards, and sending from it is an ordinary send: the safety check, scopes, roles and confirmation all apply.

## Queue, TTL and settling

A command is a queue entry, not a call. `POST /v1/vehicles/{id}/commands` takes an optional `ttlSeconds` (60 to 2,592,000; default 86,400): how long the gateway may hold it for an offline tracker. The row records `ttlSeconds` and `expiresAt` (`sentAt + ttlSeconds`).

The command reconciler (`plugins/commandReconciler.ts`, every 30 seconds) walks the `SENT` rows:

- the gateway reports the device ran it: `EXECUTED`, with the reply and time
- the gateway reports the device did not: `FAILED`
- still waiting past `expiresAt`: withdrawn from the gateway queue (best effort) and `EXPIRED`, so a relay command never fires hours after anyone stopped caring

`DELETE /v1/commands/{commandId}` withdraws a command still `SENT` and marks it `CANCELLED`; anything later answers 409. Only Flespi reports results and accepts withdrawal today; commands to Traccar and the generic HTTP gateway stay `SENT` until they expire, because those gateways cannot say more.

## Source files

- `apps/backend/prisma/schema.prisma`: model `DeviceCommand`, enums `DeviceCommandType`, `DeviceCommandStatus`
- `apps/backend/src/services/deviceCommands/DeviceCommandService.ts`: queue, send, record
- `apps/backend/src/services/deviceCommands/safety.ts`: refusal above 5 km/h or on readings older than five minutes
- `apps/backend/src/services/deviceCommands/senders.ts`: per-provider senders
- `apps/backend/src/routes/vehicles/commands.ts`: vehicle command endpoints, `/v1/commands/capabilities`
- `apps/backend/src/lib/rbac/apiScopes.ts`: `assertCommandScopes`

## Related

- [Telemetry providers](../architecture/telemetry-providers.md)
- [Vehicle detail](../user-guide/vehicle-detail.md)
