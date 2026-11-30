---
title: "Self-hosting overview"
description: "What running Routly yourself involves and a map of the operator pages."
sidebar_position: 1
---

# Self-hosting overview

Routly runs as a set of containers on one host. You provide the machine, the domain, TLS termination and backups; the repository provides the compose files, the images and the procedures.

## What you run

Services in `deploy/docker-compose.prod.yml`, each with one role:

| Service | Role |
|---|---|
| `postgres` | Metadata, users, trips, events |
| `redis` | Calculator state, rate-limit counters, ingest timestamps |
| `clickhouse` | Raw telemetry points, 90-day TTL |
| `backend` | API on `127.0.0.1:3001` |
| `frontend` | Web app on `127.0.0.1:3000` |

The `observability` profile adds `loki`, `promtail`, `grafana`, `prometheus`, `alertmanager` and `postgres-exporter`. Nothing else in the file is optional: there is no bundled proxy in production, so a host-level reverse proxy is part of the stack.

## Choose your shape

| Shape | File | Telemetry store |
|---|---|---|
| Laptop or demo | `deploy/docker-compose.yml`, builds from source, nginx on port 80 | `postgres` by default, `clickhouse` profile opt-in |
| Single-host production | `deploy/docker-compose.prod.yml`, pulls images by `TAG` from `GHCR_REPO` | `clickhouse`, required |
| With alerting and log search | Either file plus `--profile observability` | Unchanged |

## Order of operations

1. [Requirements](./requirements.md): host, software, network.
2. [Configuration](./configuration.md): copy `deploy/.env.example` to `deploy/.env` and set secrets.
3. Start the stack, then [Database migrations](./database-migrations.md): Prisma, reference vocabulary, ClickHouse schema.
4. [First admin and single sign-on](./first-admin-and-sso.md): create the first account.
5. [Connecting trackers](./connecting-trackers.md): point a gateway at the webhook.
6. [Reverse proxy and TLS](./reverse-proxy-and-tls.md): Caddy or nginx in front.
7. [Backups and restore](./backups-and-restore.md): schedule nightly archives and prove they restore.
8. [Monitoring and health](./monitoring.md): off-host ingest check and alerts.

## Support boundaries

Ours: the images published from this repository, built for `linux/amd64` and `linux/arm64` with an SBOM and a build-provenance attestation per image. Yours: the host, the OS, DNS, TLS certificates, SMTP delivery, and the backups themselves.

## When something is wrong

Start with [Runbooks](./runbooks.md): five symptom-first procedures kept in `docs/runbooks/`. Then check [Monitoring and health](./monitoring.md) for what each endpoint and alert means.

## Source files

- `docs/deployment.md`
- `deploy/docker-compose.yml`
- `deploy/docker-compose.prod.yml`
- `deploy/docker-compose.dev.yml`
- `deploy/.env.example`
- `docs/README.md`
- `.github/SECURITY.md`

## Related

- [Requirements](./requirements.md)
- [Docker Compose files](./docker-compose.md)
- [Configuration](./configuration.md)
- [Runbooks](./runbooks.md)
- [Quickstart](../getting-started/quickstart.md)
