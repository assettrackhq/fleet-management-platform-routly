---
title: "Quickstart"
description: "Bring the full stack up with Docker Compose, create the first admin and open the app."
sidebar_position: 1
---

# Quickstart

## What you will have at the end

The compose stack: `nginx` on port 80, `frontend` and `backend` behind it, plus `postgres` and `redis`. Telemetry goes into Postgres by default (`TELEMETRY_BACKEND=postgres`). ClickHouse and observability stay off unless you start their profiles. This is a laptop setup, not production; for that, read [Self-hosting overview](../self-hosting/overview.md).

## Configure

Needs Docker with Compose v2 and free ports; the repository states no memory or disk minimums.

```bash
cp deploy/.env.example deploy/.env
```

Change these before starting anything, even on a laptop: `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `CLICKHOUSE_PASSWORD` and `BETTER_AUTH_SECRET` (all four ship empty and compose refuses to start until they are set), `SECRETS_MASTER_KEY` (without it, storing partner tokens answers 503), and `FLESPI_WEBHOOK_SECRET`. Generate values with `openssl rand -hex 32`; every other variable keeps its documented default (see [Configuration](../self-hosting/configuration.md)).

## Start the stack

```bash
make -C deploy up
# or: docker compose -f deploy/docker-compose.yml up -d
```

Check health with `make -C deploy ps` and `make -C deploy health`: the latter probes the backend at `http://localhost/api/health` and the frontend at `http://localhost/health` (both through nginx on port 80, the only port this compose file publishes for them). The backend container runs `prisma migrate deploy` before the server starts, so the schema is already applied; install the reference event vocabulary (idempotent):

```bash
docker compose -f deploy/docker-compose.yml exec backend npx tsx prisma/seed-reference.ts
```

## Create the first admin

Sign-up is invite-only, so the first account comes from a script. It reads `ADMIN_EMAIL` and `ADMIN_PASSWORD` (required), and `ADMIN_ORG_SLUG` (defaults to `demo-fleet`), `ADMIN_NAME`, `ADMIN_ORG_NAME` and `ADMIN_ROLE` (defaults to `SUPER_ADMIN`):

```bash
docker compose -f deploy/docker-compose.yml exec \
  -e ADMIN_EMAIL=you@example.com \
  -e ADMIN_PASSWORD='a-strong-password' \
  -e ADMIN_ORG_SLUG=your-fleet \
  backend npx tsx scripts/create-admin.ts
```

`BETTER_AUTH_SECRET` must match the running server, or the script refuses. Then open `http://localhost` and sign in; [Signing in](../user-guide/signing-in.md) describes the screen.

## Send your first telemetry

Provider webhooks reach the backend at `/api/webhook/:provider` (nginx proxies `/api/webhook/` to `/webhook/` with larger bodies and longer timeouts). An unconfigured provider rejects rather than accepts. Probe the plumbing with `curl http://localhost/api/webhook/test` (answers `{"status":"ok",...}`); [Connecting trackers](../self-hosting/connecting-trackers.md) covers real ingestion.

## Stop, reset, clean up

```bash
make -C deploy down      # stop all services, keep data
make -C deploy db-reset  # stop and DELETE all volumes — the database is gone
```

Data lives in named volumes (`postgres_data`, `redis_data`, `backend_uploads`, `backend_storage`, and `clickhouse_data` when that profile runs).

## Source files

- `README.md`
- `deploy/docker-compose.yml`
- `deploy/.env.example`
- `deploy/Makefile`
- `apps/backend/scripts/create-admin.ts`
- `apps/backend/prisma/seed-reference.ts`
- `deploy/docker/nginx/nginx.conf`
- `apps/backend/Dockerfile`

## Related

- [Demo mode](./demo-mode.md)
- [Local development](./local-development.md)
- [Self-hosting overview](../self-hosting/overview.md)
- [First admin and single sign-on](../self-hosting/first-admin-and-sso.md)
- [Connecting trackers](../self-hosting/connecting-trackers.md)
- [Configuration](../self-hosting/configuration.md)
