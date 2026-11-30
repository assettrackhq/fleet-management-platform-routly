---
title: "Requirements"
description: "Host, software, network and sizing needs for a deployment."
sidebar_position: 2
---

# Requirements

## Host

Any `linux/amd64` or `linux/arm64` machine that runs Docker: every published image ships for both architectures. `docs/deployment.md` uses Ubuntu 22.04 or similar.

There are no CPU or memory limits in the compose files, so there is no per-service reservation to quote. The one measured sizing signal is in `deploy/docker/clickhouse/migrations/`: six days of the reference fleet is 2.75 MiB in ClickHouse, so ninety days is around 40 MiB. Telemetry storage is not what sizes the host; Postgres and headroom for dumps do.

## Software

- Docker 24+ and Docker Compose v2.
- A reverse proxy with TLS in front of production: Caddy (the documented setup) or nginx.
- Node 26 (`.nvmrc`) and pnpm 9 (the Dockerfiles install `pnpm@9.15.0`) only if you build images from source. Running published images needs neither.

## Network

Published ports in `deploy/docker-compose.prod.yml`:

| Port | Bound to | Served by |
|---|---|---|
| `3001` | `127.0.0.1` only | Backend API |
| `3000` | `127.0.0.1` only | Frontend |
| `9093`, `9090`, `3002` | `127.0.0.1` only, observability profile | Alertmanager, Prometheus, Grafana |
| `3100` | All interfaces, observability profile | Loki |

The default `deploy/docker-compose.yml` publishes only nginx on port 80. Either way, inbound traffic from gateways and browsers arrives through your proxy; the app containers are not reachable directly.

Outbound, the backend needs to reach your telemetry gateway (Flespi), your OIDC issuer for discovery, your SMTP host for mail, and the geocoding providers (Nominatim, Photon) if trip addresses are on.

## External accounts

All optional. Configure at least one telemetry source, the rest only if you use the feature:

| Account | Variable | Used for |
|---|---|---|
| Flespi token | `FLESPI_TOKEN`, per-partner tokens in the console | Telemetry ingest, outbound commands |
| SMTP server | `SMTP_HOST` and friends | Alert mail, scheduled reports |
| OIDC provider | `OIDC_ISSUER` and friends | Single sign-on |

Without `SMTP_HOST`, mail is off and notifications stay in the app. Without `OIDC_ISSUER`, email and password remain the only sign-in.

## Source files

- `docs/deployment.md`
- `deploy/docker-compose.prod.yml`
- `apps/backend/Dockerfile`
- `.nvmrc`
- `README.md`

## Related

- [Docker Compose files](./docker-compose.md)
- [Reverse proxy and TLS](./reverse-proxy-and-tls.md)
