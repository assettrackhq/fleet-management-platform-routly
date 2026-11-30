---
title: "Configuration"
description: "Environment variables grouped by purpose, with what is required and what is safe to leave alone."
sidebar_position: 4
---

# Configuration

## How configuration flows

One `.env` file in `deploy/`, copied from `deploy/.env.example`. Compose reads it and passes each variable into the container that needs it; the backend reads its own process environment at boot.

`VITE_*` variables are the exception: Vite inlines them when the frontend image is built, and compose passes none, so a `VITE_*` line in `deploy/.env` reaches nothing. The image is built without `VITE_API_URL` and calls `/api` on its own origin, which nginx proxies to the backend; pointing it elsewhere means building the image yourself with `--build-arg VITE_API_URL=...`. The admin console names no host at all in production: same-host nginx proxies `/api` to the backend, so the session cookie stays first-party.

## Required in production

The backend refuses to boot in production when `BETTER_AUTH_SECRET` is empty, shorter than 32 characters or one of the published placeholders (the example files' values and the library default); generate it with `openssl rand -hex 32`. Compose itself fails fast on an unset or empty `BETTER_AUTH_SECRET`, `POSTGRES_PASSWORD`, `REDIS_PASSWORD` or `CLICKHOUSE_PASSWORD`, in `docker-compose.yml` and `docker-compose.prod.yml` alike, and the production file also on `GHCR_REPO`, `BETTER_AUTH_URL` and `CORS_ORIGIN`. Only `docker-compose.dev.yml` (databases for local development) carries fixed passwords. Beyond those, each feature is off until its secret is set:

| Variable | Without it |
|---|---|
| `BETTER_AUTH_URL`, `CORS_ORIGIN` | `docker-compose.prod.yml` refuses to start; set both to the public URL. `docker-compose.yml` defaults both to `http://localhost`, so leave them unset on a laptop |
| `SECRETS_MASTER_KEY` | Storing a partner Flespi token answers 503; nothing else is affected |
| `FLESPI_WEBHOOK_SECRET`, `TRACCAR_WEBHOOK_SECRET`, `GENERIC_WEBHOOK_SECRET` | That provider's webhook answers 500 rather than accepting unauthenticated |
| `SMTP_HOST` | Mail is off; notifications stay in the app |
| `OIDC_ISSUER` plus client id and secret | No SSO button; setting the issuer alone refuses the boot |

## Groups

The full catalogue lives in [Environment variables](../reference/environment-variables.md). The groups that matter to most operators:

- **Compose and images**: `COMPOSE_PROJECT_NAME`, `TAG`, `GHCR_REPO`.
- **Postgres and Redis**: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `REDIS_PASSWORD`. Redis runs with a 512 MB ceiling and `noeviction` in production.
- **Telemetry store**: `TELEMETRY_BACKEND` (`postgres` or `clickhouse`), `CLICKHOUSE_USER`, `CLICKHOUSE_PASSWORD`, `CLICKHOUSE_DB`.
- **Auth and SSO**: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `OIDC_*` (see [First admin](./first-admin-and-sso.md)).
- **Telemetry providers and device commands**: `FLESPI_TOKEN`, `FLESPI_WEBHOOK_SECRET`, `TRACCAR_*`, `GENERIC_*`, `ALLOW_UNAUTHENTICATED_INGEST` (dev only).
- **AI agents and background jobs**: `PUBLIC_URL` turns on OAuth for agents (unset, they cannot connect), `JOB_RUNNER=false` stops an instance from running `/v1/jobs` work (see [Connecting AI agents](../api/agents.md)).
- **Rate limiting and proxy trust**: `RATE_LIMIT_MAX`, `TRUST_PROXY` (default trusts private peers; see [Reverse proxy](./reverse-proxy-and-tls.md)).
- **API docs and metrics**: `ENABLE_API_DOCS` (docs off in production unless `true`), `METRICS_TOKEN` (set when anything but the bundled nginx fronts the backend).
- **Ingest freshness**: `INGEST_STALE_AFTER_SECONDS` (default 900).
- **Offline and fuel defaults**: `OFFLINE_THRESHOLD_MINUTES` (default 10), `FUEL_PRICE_PER_LITER`, `FUEL_CURRENCY`; organisations override these.
- **Geocoding**: on unless `GEOCODING_ENABLED=false`; provider URLs and polling knobs.
- **Email**: `SMTP_*`, `NOTIFY_EMAIL_THROTTLE_SECONDS` (default 900).
- **Backups**: `BACKUP_DIR`, `BACKUP_RETENTION_DAYS`, `BACKUP_PG_MODE`, `BACKUP_GPG_RECIPIENT`, `BACKUP_REMOTE`.
- **RBAC compatibility**: `RBAC_UNGRANTED_USER_ACCESS` (only `organization` is honoured; see [Security checklist](./security-checklist.md)).

## Generating secrets

```bash
openssl rand -hex 32
```

Use it for `BETTER_AUTH_SECRET`, `FLESPI_WEBHOOK_SECRET` and `SECRETS_MASTER_KEY` (32 bytes minimum; hex or base64). Losing `SECRETS_MASTER_KEY` makes stored partner tokens unreadable; each partner needs its token stored again.

## Changing a value later

Most variables need only a container restart. Three do not:

- `CLICKHOUSE_USER` and `CLICKHOUSE_PASSWORD` are read on first boot only; changing them later does not rewrite an existing volume.
- `CLICKHOUSE_DB` names objects in `deploy/docker/clickhouse/*.sql`, which Docker cannot substitute into; `ch:migrate` warns when the two disagree.
- `VITE_*` needs a frontend rebuild.

## Source files

- `deploy/.env.example`
- `apps/backend/.env.example`
- `apps/frontend/.env.example`
- `apps/admin/.env.example`
- `deploy/docker-compose.prod.yml`
- `docs/deployment.md`

## Related

- [Environment variables](../reference/environment-variables.md)
- [Security checklist](./security-checklist.md)
