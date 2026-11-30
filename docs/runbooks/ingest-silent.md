# Telemetry ingest silent

## Symptoms

- `TelemetryIngestSilent` (nothing processed in 15 min), `TelemetryStoredZero`
  (traffic but `stored=0`), or `TelemetryStorageErrors` (batch writes rejected).
- Map goes stale while the API itself stays healthy — **the backend being
  healthy is the usual case here, so check the provider side first.**

## Diagnose

In this order — each step is cheaper than the next:

1. **Provider delivery log.** A 401 there is authentication, not a Routly
   problem. Verify the webhook secret matches on both sides
   (`FLESPI_WEBHOOK_SECRET` / `TRACCAR_WEBHOOK_SECRET` in `deploy/.env` vs the
   provider's stream config).
2. **Provider stream config and API token.** Token rotated or stream paused on
   their side is the commonest silent cause.
3. **Device identity.** Confirm the device IMEI matches the vehicle's `ident`
   in Routly — unmatched points are dropped, not stored.
4. **Route reachable:** `curl https://your-domain/api/webhook/test`.
5. **Storage backend** (only for `TelemetryStoredZero` / `TelemetryStorageErrors`):
   - `TELEMETRY_BACKEND=postgres` → [`postgres-down.md`](./postgres-down.md).
   - `clickhouse` → `$dc exec clickhouse clickhouse-client -q "SELECT 1"`, then
     `SELECT count() FROM routly.telemetry`.

Backend logs for the ingest path:

```bash
docker compose -f deploy/docker-compose.prod.yml logs --tail=100 backend | grep -i webhook
```

## Fix

Fix at the layer found above — secret/token/ident on the provider side, storage
on ours. There is no generic "restart the backend" step here on purpose:
a healthy backend restarted for a provider-side problem only adds a gap.

## Verify

Send one known device position (or wait one reporting interval), then:

```bash
# A fresh row for the device in the telemetry store, timestamped now.
# Postgres backend (table "telemetry", @@map in schema.prisma):
docker compose -f deploy/docker-compose.prod.yml exec postgres psql -U ${POSTGRES_USER:-routly} \
  -c 'SELECT ident, max(timestamp) FROM "telemetry" GROUP BY ident ORDER BY 2 DESC LIMIT 5;'
# ClickHouse backend:
docker compose -f deploy/docker-compose.prod.yml exec clickhouse clickhouse-client \
  -q "SELECT ident, max(timestamp) FROM routly.telemetry GROUP BY ident ORDER BY max(timestamp) DESC LIMIT 5"
```

`TelemetryIngestSilent` resolves on its own at the next processed webhook.
