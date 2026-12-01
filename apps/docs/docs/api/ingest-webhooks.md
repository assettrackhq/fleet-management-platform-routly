---
title: "Ingest webhooks"
description: "The endpoints gateways post telemetry to: URL, authentication, payloads, responses and retry behaviour."
sidebar_position: 7
---

# Ingest webhooks

Gateways push telemetry by posting provider payloads to the backend. These routes are public at the session layer and authenticate per provider instead. This page covers intake only; subscriptions the platform calls out to live under `/v1/admin/webhooks` and are a separate feature.

## Endpoints

| Method and path | Purpose |
|---|---|
| `POST /webhook/{provider}` | Submit one batch of telemetry |
| `GET /webhook/test` | Check the endpoint is ready; answers `{ "status": "ok", "timestamp", "message" }` |

`{provider}` is one of `flespi`, `traccar` or `generic`. The body must be JSON; the route keeps the raw body for signature checks, so send it as `application/json`.

```bash
curl -X POST http://localhost:3001/webhook/traccar \
  -H 'Content-Type: application/json' \
  -H 'x-webhook-secret: REPLACE_ME' \
  -d '[{"deviceId": "358...", "latitude": 50.45, "longitude": 30.52}]'
```

## Authentication

Each provider verifies its own credential and rejects with `401` on a missing or wrong one. An unconfigured secret always answers `500` rather than accepting the request; `ALLOW_UNAUTHENTICATED_INGEST=true` is the explicit development opt-out.

| Provider | Mechanism | Secret variable |
|---|---|---|
| `flespi` | `x-flespi-signature` HMAC-SHA256 over the raw body (preferred), or `x-webhook-secret`, or opt-in IP bypass via `ALLOW_FLESPI_IP_BYPASS` with `FLESPI_TRUSTED_IPS` (default `185.213.2.0/24`) | `FLESPI_WEBHOOK_SECRET` |
| `traccar` | `x-webhook-secret` header, matching the single `forward.header` entry in the Traccar config | `TRACCAR_WEBHOOK_SECRET` |
| `generic` | `x-webhook-secret` header compared in constant time | `GENERIC_WEBHOOK_SECRET` |

A missing secret in any environment answers `500` (`Webhook secret not configured`): configure the variable rather than working around it.

## Payloads

`traccar` accepts a single position object or an array of them. `generic` accepts arbitrary JSON shaped by the `GENERIC_PROVIDER_FIELD_MAPPING` object, which maps incoming fields to latitude, longitude and the other canonical readings. `flespi` accepts its gateway format. Unparseable bodies are rejected; see the provider sources for the exact shapes.

## Responses

| Status | Body | Meaning |
|---|---|---|
| `200` | `{ "success": true, "processed", "stored", "skipped", "events", "errors" }` | Batch processed synchronously |
| `202` | `{ "success": true, "queued", "messageId" }` | Accepted into the ingestion buffer when `WEBHOOK_BUFFER_ENABLED=true` |
| `400` | `{ "success": false, "error": "Invalid payload format" }` | Body did not parse as the provider's format |
| `404` | `{ "success": false, "error": "Unknown provider: ..." }` | No provider with that id |
| `500` | `{ "success": false, "error": ... }` | Secret not configured, storage failed or internal error |
| `503` | `{ "success": false, "error": "Webhook buffer at capacity" }` | Buffer backlog reached `WEBHOOK_BUFFER_MAX_STREAM_LENGTH` |

An empty batch answers `200` with zero counts.

## Retry contract

Gateways must treat any non-2xx as not delivered and redeliver with backoff. On `503` slow down: the buffer is full and resending at the same rate only extends the backlog. Storage is idempotent, so a redelivery after a lost response does not duplicate readings.

## Testing

`GET /webhook/test` needs no credential and reports readiness only; it stores nothing. For a full check, post a real batch to `POST /webhook/{provider}` in a non-production deployment with `ALLOW_UNAUTHENTICATED_INGEST=true`.

## Source files

- `apps/backend/src/routes/webhook/index.ts`
- [`fleet-telematics-engine/src/ingest/providers/flespi/auth.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/ingest/providers/flespi/auth.ts)
- [`fleet-telematics-engine/src/ingest/providers/traccar/index.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/ingest/providers/traccar/index.ts)
- [`fleet-telematics-engine/src/ingest/providers/generic/index.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/ingest/providers/generic/index.ts)
- `apps/backend/src/plugins/webhookBuffer/index.ts`
- `apps/backend/.env.example`

## Related

- [Telemetry ingestion and data flow](../architecture/telemetry-ingestion.md)
- [Telemetry providers](../architecture/telemetry-providers.md)
- [Connecting trackers](../self-hosting/connecting-trackers.md)
