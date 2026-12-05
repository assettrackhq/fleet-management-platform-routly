---
title: "Connecting trackers"
description: "Point a gateway at Routly and confirm that data arrives."
sidebar_position: 6
---

# Connecting trackers

Trackers never talk to Routly directly. A gateway (Flespi, Traccar, or any HTTP source) posts telemetry to `POST /webhook/:provider`, which behind the proxy is `https://your-domain.com/api/webhook/<flespi|traccar|generic>`.

## Pick a gateway

| Gateway | When |
|---|---|
| Flespi | Hosted, 1,400+ device models, fastest to production |
| Traccar | Self-hosted protocol gateway, 200+ protocols, no raw device traffic leaves your network |
| Generic HTTP | Custom integrations or platforms that can send webhooks, with a field mapping you define |

## Flespi

1. In Flespi, create a stream of type `custom-server` pointing at `https://your-domain.com/api/webhook/flespi`.
2. Send either the `x-webhook-secret` header with your `FLESPI_WEBHOOK_SECRET`, or an `x-flespi-signature` HMAC.
3. Import the device inventory: `FLESPI_IDENTS="id1 id2" pnpm --filter @routly/backend ops:sync-flespi`.

One `FLESPI_TOKEN` covers the deployment; fleets sold through integrators store a token per partner in the admin console instead, encrypted under `SECRETS_MASTER_KEY`.

## Traccar

In Traccar's `traccar.xml`, set `forward.type` to `json` (Traccar's default, `url`, sends query parameters Routly does not read), `forward.url` to `https://your-domain.com/api/webhook/traccar` and `forward.header` to `x-webhook-secret: <your TRACCAR_WEBHOOK_SECRET>`. Rarely-changed tuning lives in `TRACCAR_TIME_SOURCE` (`fixTime` default), `TRACCAR_MILEAGE_SOURCE` (`totalDistance` default) and `TRACCAR_SPEED_UNIT` (`knots` default).

## Generic HTTP

Set `GENERIC_WEBHOOK_SECRET` and optionally `GENERIC_PROVIDER_FIELD_MAPPING`, a JSON object of dot-notation paths. Unset, each message is read from `ident`, `timestamp` (ISO 8601 or epoch seconds), `latitude` and `longitude`; a mapping such as `{"timestamp":"ts","latitude":"lat","longitude":"lon"}` renames them. The body accepts an array of messages, a `{ "messages": [...] }` wrapper, or a single message object. Authentication is the same `x-webhook-secret` header; without the secret the endpoint answers 500 in production rather than accepting unauthenticated.

## Registering vehicles

A point is keyed by `ident` (usually the IMEI). If no vehicle carries that ident, the point is stored but no calculator runs on it. Three ways to close the gap:

- Create the vehicle in the app with the device's IMEI as its `ident`. A mismatch here is the most common reason a connected device never appears.
- Run the registration script inside the backend container. It creates a placeholder vehicle for every tracker that reported in the last 30 days (`--days=<n>` to change) and has no device record, reading whichever store `TELEMETRY_BACKEND` selects. Without `--apply` it is a dry run; `--org` may be left out when the install has one organisation.

  ```bash
  docker compose -f deploy/docker-compose.yml exec backend npx tsx scripts/register-devices.ts --org=<slug> --apply
  ```

- Allocate the device to a customer through a partner in the admin console.

## Verify

Check `GET /health/ingest` for freshness, the admin console's ingest health view, and backend logs. Common failures: 401 means the secret or header is wrong; 500 `Webhook secret not configured` means the provider secret is unset; 503 on the buffered path means the Redis stream backlog passed its ceiling and the provider should retry.

`ALLOW_UNAUTHENTICATED_INGEST=true` disables webhook authentication but is hard-ignored in production: a development convenience only.

## Source files

- `docs/deployment.md`
- `deploy/.env.example`
- `apps/backend/.env.example`
- `apps/backend/src/routes/webhook/index.ts`
- `apps/backend/scripts/sync-flespi-vehicles.ts`
- `apps/backend/scripts/register-devices.ts`
- `deploy/docker/nginx/nginx-production.conf`

## Related

- [Telemetry providers](../architecture/telemetry-providers.md)
- [Ingest webhooks](../api/ingest-webhooks.md)
- [Monitoring and health](./monitoring.md)
