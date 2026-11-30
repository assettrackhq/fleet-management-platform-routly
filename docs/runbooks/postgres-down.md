# Postgres down

## Symptoms

- `PostgresDown` (critical) or `DatabaseErrors` (critical) firing.
- Backend `/health/ready` fails while `/health/live` passes.
- Writes fail. With `TELEMETRY_BACKEND=postgres` — the default in
  `deploy/docker-compose.yml`, not in `deploy/docker-compose.prod.yml`, which leaves it on
  `clickhouse` — that is the telemetry as well as the metadata.

Note the inhibition: `DatabaseErrors` silences `TelemetryStorageErrors` in
Alertmanager, so page about the database, not the ingest.

## Diagnose

```bash
dc="docker compose -f deploy/docker-compose.prod.yml"
$dc ps postgres
$dc logs --tail=50 postgres
$dc exec postgres psql -U ${POSTGRES_USER:-routly} -c "SELECT 1"
```

1. **Container down** — OOM or disk first: `docker stats --no-stream`,
   `df -h /var/lib/docker`. Postgres does not fall over on its own.
2. **Connections near limit** — `PostgresConnectionsNearLimit` (warning, 85%)
   fires before the refusal. Find the holders before raising the ceiling:
   `SELECT count(*), state FROM pg_stat_activity GROUP BY state;`
3. **Exporter down, not the database** — `PostgresExporterDown` means the
   metrics stopped, and `PostgresDown` cannot fire while it holds. Check the
   exporter container before declaring the database healthy.

## Fix

```bash
$dc up -d postgres
# Connections exhausted and the holders are stale backend workers:
$dc restart backend
```

If the data itself is damaged, do not improvise — restore from backup:
[`backup-restore.md`](./backup-restore.md). `prisma migrate reset` deletes
data; it is a dev command, not a recovery step.

## Verify

```bash
$dc exec postgres psql -U ${POSTGRES_USER:-routly} -c "SELECT 1"
curl -fsS http://127.0.0.1:3001/health/ready
$dc exec backend npx prisma migrate status   # "Database schema is up to date"
```
