---
title: "Services and ports"
description: "Every container, port, volume and healthcheck across the compose files."
sidebar_position: 6
---

# Services and ports

The default stack publishes one port: `80` on `nginx`. Every other service talks over the `routly-network` bridge network and is not reachable from the host. Development (`deploy/docker-compose.dev.yml`) publishes database ports instead, so local apps can connect.

## Default stack (`deploy/docker-compose.yml`)

| Service | Image | Profile | Ports | Volume | Healthcheck | Depends on |
|---|---|---|---|---|---|---|
| `nginx` | built from `deploy/docker/nginx` | always | `80:80` | none | none | `frontend`, `backend` (`service_healthy`) |
| `frontend` | built from `apps/frontend/Dockerfile` | always | none | none | `wget http://127.0.0.1:3000` | none |
| `backend` | built from `apps/backend/Dockerfile` | always | none | `backend_uploads:/app/uploads`, `backend_storage:/app/storage` | `wget http://127.0.0.1:3001/health` | `postgres`, `redis` (`service_healthy`) |
| `postgres` | `postgres:16-alpine` | always | none | `postgres_data`, `./docker/postgres/init.sql` (ro) | `pg_isready -U routly -d routly` | none |
| `redis` | `redis:7-alpine` | always | none | `redis_data:/data` | `redis-cli -a <password> ping` | none |
| `clickhouse` | `clickhouse/clickhouse-server:24.8-alpine` | `clickhouse` | none | `clickhouse_data`, `./docker/clickhouse/init.sql` (ro) | none | none |
| `loki` | `grafana/loki:2.9.8` | `observability` | `3100:3100` | `loki_data`, loki config and rules (ro) | none | none |
| `promtail` | `grafana/promtail:2.9.8` | `observability` | none | docker containers and socket (ro) | none | `loki` |
| `grafana` | `grafana/grafana:11.1.0` | `observability` | `3002:3000` | `grafana_data`, provisioning (ro) | none | `loki` |
| `prometheus` | `prom/prometheus:v2.54.1` | `observability` | `9090:9090` | `prometheus_data`, prometheus config and rules (ro) | none | none |
| `postgres-exporter` | `prometheuscommunity/postgres-exporter:v0.15.0` | `observability` | none | none | none | `postgres` (`service_healthy`) |

Start the opt-in profiles with `docker compose --profile clickhouse up -d` or `--profile observability`. There is no `alertmanager` service in the default file.

## Production stack (`deploy/docker-compose.prod.yml`)

Same images pulled from `ghcr.io/${GHCR_REPO}` instead of built, with these differences:

- `backend` publishes `127.0.0.1:3001:3001` and requires `clickhouse` healthy.
- `frontend` publishes `127.0.0.1:3000:3000`.
- `postgres`, `redis` and `clickhouse` are always on (no profiles) and publish no ports.
- `loki` publishes `3100:3100`; `promtail` follows `loki`.
- `grafana` publishes `127.0.0.1:3002:3000` and requires `GRAFANA_ADMIN_PASSWORD`: the container exits when it is empty or a value these files once shipped, while every service outside the profile starts without it.
- `prometheus` publishes `127.0.0.1:9090:9090` with 30-day retention (15 days in the default file).
- `alertmanager` (`prom/alertmanager:v0.27.0`) publishes `127.0.0.1:9093:9093`.
- `postgres-exporter` publishes no port; Prometheus reaches it over the compose network.

## Development databases (`deploy/docker-compose.dev.yml`)

| Service | Host port | Notes |
|---|---|---|
| `postgres` | `5432` | Fixed credentials `routly` / `routly_dev`. |
| `redis` | `6379` | No password. |
| `clickhouse` | `8123` (HTTP), `9000` (native) | `clickhouse` profile only; empty password on the `default` user. |

## Internal versus public

- Public by design: `nginx` port `80` (default stack). Everything else in the default stack is either unbound or on the compose network.
- Bound to loopback in production: backend `3001`, frontend `3000`, Grafana `3002`, Prometheus `9090`, Alertmanager `9093`. Neither Prometheus nor Alertmanager authenticates on its own, which is why they never face the network.
- Published on all interfaces in both compose files: Loki `3100`. Keep it behind a firewall or bind it to loopback if log contents must not leave the host.
- Never published: `postgres`, `redis`, `clickhouse` (except in the dev file), `postgres-exporter`.

## Source files

- `deploy/docker-compose.yml`
- `deploy/docker-compose.prod.yml`
- `deploy/docker-compose.dev.yml`
- `deploy/docker/nginx/`
- `deploy/docker/prometheus/prometheus.yml`
- `deploy/docker/alertmanager/alertmanager.yml`

## Related

- [Docker Compose files](../self-hosting/docker-compose.md)
- [Monitoring and health](../self-hosting/monitoring.md)
- [Environment variables](./environment-variables.md)
