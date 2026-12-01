---
title: "Telemetry providers"
description: "The gateway adapters (Flespi, Traccar, generic HTTP): interface, authentication, normalisation and commands."
sidebar_position: 4
---

# Telemetry providers

Three gateways feed `POST /webhook/:provider`: Flespi, Traccar and generic HTTP. They are registered on module load in `routes/webhook/index.ts` via `registerProvider`.

## The provider contract

Every provider implements `TelemetryProvider` (`services/telemetry-providers/types.ts`):

- `id` and `name`: the `id` is the `:provider` URL segment.
- `verifyAuth(request)`: returns null when the request is authentic, otherwise a status code and error body.
- `parsePayload(body)`: splits the body into `RawMessage` envelopes, or null for an unrecognised format.
- `extractDeviceKey(raw)`: provider device id and/or `ident` (IMEI or serial) used to match the message to a vehicle.
- `normalize(raw, config)`: converts one message to `NormalizedMessage` using the vehicle's sensor config, or null to skip it.

Everything downstream (dedupe, storage, calculators, events) works on `NormalizedMessage` and never sees the vendor format.

## Flespi

Authentication checks three mechanisms in order: IP allow-list (opt-in, off by default), HMAC-SHA256 in `x-flespi-signature` over the raw body (preferred), shared secret in `x-webhook-secret` compared in constant time. Anything matching none answers 401.

| Variable | Meaning |
|---|---|
| `FLESPI_WEBHOOK_SECRET` | Shared secret for signature and header checks |
| `FLESPI_TOKEN` | Token for Flespi API calls |
| `FLESPI_API_URL` | Flespi API base URL |
| `ALLOW_FLESPI_IP_BYPASS` | Enables the IP bypass; off by default |
| `FLESPI_TRUSTED_IPS` | Comma or space separated CIDRs; default `185.213.2.0/24` |

The bypass is dangerous behind `trustProxy`: the client IP comes from forwarded headers, which a direct caller can forge. Per-partner tokens live in the encrypted partner credential and are resolved in `flespi/registry.ts`.

## Traccar

A self-hosted Traccar acts as protocol gateway and forwards to `POST /webhook/traccar`.

| Variable | Meaning |
|---|---|
| `TRACCAR_WEBHOOK_SECRET` | Shared secret; set the same value in Traccar's `forward.header` |
| `TRACCAR_TIME_SOURCE` | Which timestamp to use; default `fixTime` |
| `TRACCAR_MILEAGE_SOURCE` | `totalDistance` (default) or `odometer` |
| `TRACCAR_SPEED_UNIT` | Unit in the payload; Traccar sends knots and the provider converts to km/h |
| `TRACCAR_URL`, `TRACCAR_API_TOKEN` | Traccar REST API for device commands |

## Generic HTTP

Any gateway that posts JSON, with field names mapped by configuration.

| Variable | Meaning |
|---|---|
| `GENERIC_WEBHOOK_SECRET` | Shared secret for the webhook |
| `GENERIC_PROVIDER_FIELD_MAPPING` | JSON object mapping canonical fields to payload fields, for example `{"timestamp":"ts","latitude":"lat","longitude":"lon"}` |
| `GENERIC_COMMAND_URL`, `GENERIC_COMMAND_SECRET` | Where Routly posts the canonical command JSON (`generic/commands.ts`) |

## Failure behaviour

An unconfigured provider rejects the request (500) rather than accepting it unauthenticated, in every environment. `ALLOW_UNAUTHENTICATED_INGEST` (in `.env.example`, default false) is the only opt-out: an explicit development convenience, ignored when `NODE_ENV=production`.

## Adding a provider

1. Implement `TelemetryProvider` in a new folder under `services/telemetry-providers/`.
2. Register it in `routes/webhook/index.ts`.
3. Add normaliser tests beside it.
4. Document every variable in `apps/backend/.env.example`.

## Source files

- [`fleet-telematics-engine/src/ingest/providers/types.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/ingest/providers/types.ts), `registry.ts`, `commands.ts`
- [`fleet-telematics-engine/src/ingest/providers/flespi/`](https://github.com/assettrackhq/fleet-telematics-engine/tree/main/packages/fleet-telematics-engine/src/ingest/providers/flespi), `traccar/`, `generic/`
- `apps/backend/src/routes/webhook/index.ts`, `apps/backend/.env.example`

## Related

- [Telemetry ingestion and data flow](./telemetry-ingestion.md)
- [Ingest webhooks](../api/ingest-webhooks.md)
- [Device commands](../concepts/device-commands.md)
- [Connecting trackers](../self-hosting/connecting-trackers.md)
