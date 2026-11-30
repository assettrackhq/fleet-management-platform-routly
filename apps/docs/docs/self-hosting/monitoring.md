---
title: "Monitoring and health"
description: "Health endpoints, metrics, logs, the observability profile and the alerts that ship with it."
sidebar_position: 11
---

# Monitoring and health

## Health endpoints

| Endpoint | What it checks | Use for |
|---|---|---|
| `GET /health` | Process is running | Docker healthcheck, load balancer |
| `GET /health/live` | Same as above | Orchestrator liveness |
| `GET /health/ready` | Redis, Postgres, ClickHouse (`skipped` when telemetry lives in Postgres); answers 503 unless healthy | Readiness, de-pooling |
| `GET /health/ingest` | Seconds since the last stored message; 503 past `INGEST_STALE_AFTER_SECONDS` (default 900) | Off-host uptime monitor |

`/health/ready` also reports the ingest state, but deliberately excludes it from the verdict: silent devices are not a reason to restart the container. That signal belongs to `/health/ingest` and the alerts below. Failure detail goes to the log; the probe itself answers one word (`unreachable`).

## Metrics

`GET /metrics` exposes Prometheus counters, all prefixed `routly_`: HTTP requests and durations, webhook messages received, stored, unmatched (no vehicle for the ident) and failed per stage, events generated per type, and rate-limit rejections. The endpoint sits outside the session guard, so pass `METRICS_TOKEN` as a bearer token when anything but the bundled nginx fronts the backend; without it, a scrape without the token answers 401 once the token is set.

## Logs

The backend logs to stdout; Promtail ships the container logs to Loki. `LOG_LEVEL` sets verbosity, `LOG_PRETTY=false` keeps production output single-line JSON.

## The observability profile

```bash
docker compose -f deploy/docker-compose.prod.yml --profile observability up -d
```

Loki (`3100`), Promtail, Prometheus (`127.0.0.1:9090`, 30-day retention in prod), Alertmanager (`127.0.0.1:9093`, no authentication, hence loopback) and Grafana (`127.0.0.1:3002`, credentials from `GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD`; the password has no default, and Grafana exits until `deploy/.env` sets one, e.g. `openssl rand -hex 24`), with dashboards and datasources provisioned from `deploy/docker/grafana/provisioning/`. Prometheus scrapes the backend over the internal network, so blocking `/api/metrics` at the proxy costs nothing.

## Alerts

| Alert | Source | Meaning |
|---|---|---|
| `TelemetryIngestSilent` | Loki, critical | No webhook processed in 15 minutes |
| `TelemetryStoredZero` | Loki, critical | Webhooks arrive but `stored=0` over 10 minutes |
| `TelemetryStorageErrors` | Loki, critical | A telemetry batch write failed in 5 minutes |
| `HighErrorRate`, `CriticalError` | Loki, warning/critical | Error volume or a fatal-class line |
| `SlowRequests` | Loki, warning | Mean response time above 3 s over 5 minutes |
| `AuthFailureSpike` | Loki, warning | Login failure rate above 0.5/s |
| `DatabaseErrors` | Loki, critical | DB connectivity lines in the log |
| `PostgresDown` | Prometheus, 2 min | `pg_up == 0` |
| `PostgresConnectionsNearLimit`, `PostgresExporterDown` | Prometheus, 5 min | Connection pressure, exporter silent |

Delivery is configured in `deploy/docker/alertmanager/alertmanager.yml`, which reads no environment variables: edit the SMTP block and the `to:` addresses there, then prove it with the `amtool alert add` command in the file's header comment.

## Off-host checks

Poll `/health/ingest` from outside the host. The Loki rules cover "the app is up but no data arrives"; they cannot report the host going away, because they go away with it.

## Source files

- `apps/backend/src/plugins/healthCheck.ts`
- `apps/backend/src/plugins/ingestHealth.ts`
- `apps/backend/src/plugins/metrics.ts`
- `deploy/docker/prometheus/prometheus.yml`
- `deploy/docker/prometheus/rules/postgres.yml`
- `deploy/docker/loki/rules/fake/routly-alerts.yml`
- `deploy/docker/alertmanager/alertmanager.yml`
- `deploy/docker/grafana/provisioning/`
- `docs/deployment.md`

## Related

- [Runbooks](./runbooks.md)
- [Ingest health](../admin-console/ingest-health.md)
