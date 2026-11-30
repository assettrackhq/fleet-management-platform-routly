# Routly Deployment Guide

Deploying Routly on a server.

Two ways to run it, and they differ only in where the images come from:

- **`deploy/docker-compose.yml`** builds the backend and frontend images from this
  checkout. Nothing to publish, nothing to log in to. Start here.
- **`deploy/docker-compose.prod.yml`** pulls pre-built images and adds the production
  profile — alerting, log shipping, tighter restart policy. Point `GHCR_REPO` at
  this project's images to run a published release, or at a repository you
  control to run your own build; there is deliberately no default, because
  which one you are running should be a thing you chose.

```bash
# The published images, built on every tag for linux/amd64 and linux/arm64,
# with an SBOM and build provenance attached.
GHCR_REPO=assettrackhq/fleet-management-platform-routly
TAG=0.1.0    # the image tag has no leading v; or latest
```

For a local development stack, see [README.md](./README.md).

## Prerequisites

- Ubuntu 22.04+ or similar Linux
- Docker 24+ and Docker Compose v2
- Domain with DNS configured
- A telemetry provider account (Flespi) or a Traccar gateway you run yourself

## Quick Deploy

```bash
# 1. Clone repository
git clone https://github.com/assettrackhq/fleet-management-platform-routly.git routly
cd routly

# 2. Configure environment (compose reads deploy/.env)
cp deploy/.env.example deploy/.env
nano deploy/.env  # Edit with your values. BETTER_AUTH_URL and CORS_ORIGIN have no
                  # default here: set both to your public origin, e.g.
                  # https://your-domain.com, or step 4 refuses to start

# 3. Generate secrets
echo "BETTER_AUTH_SECRET=$(openssl rand -hex 32)" >> deploy/.env
echo "FLESPI_WEBHOOK_SECRET=$(openssl rand -hex 32)" >> deploy/.env

# 4. Start services
docker compose -f deploy/docker-compose.prod.yml up -d

# 5. Apply the ClickHouse schema and install the event vocabulary
#    (the backend applied the Postgres migrations when it started)
docker compose -f deploy/docker-compose.prod.yml exec backend npx tsx scripts/clickhouse-migrate.ts
docker compose -f deploy/docker-compose.prod.yml exec backend npx tsx prisma/seed-reference.ts

# 6. Create the first admin (sign-up is invite-only)
docker compose -f deploy/docker-compose.prod.yml exec \
  -e ADMIN_EMAIL=you@example.com \
  -e ADMIN_PASSWORD='a-strong-password' \
  -e ADMIN_ORG_SLUG=your-fleet \
  backend npx tsx scripts/create-admin.ts

# 7. Verify
docker compose -f deploy/docker-compose.prod.yml ps
curl http://localhost:3001/health
```

## Shipping a change

```bash
cd /opt/routly
git pull

# Rebuild whatever changed and restart it.
docker compose -f deploy/docker-compose.yml build backend frontend
docker compose -f deploy/docker-compose.yml up -d backend frontend

# Re-install the reference event vocabulary (idempotent).
docker compose -f deploy/docker-compose.yml exec backend npx tsx prisma/seed-reference.ts

# Confirm it came back.
curl -fsS http://localhost/api/health
```

The new backend container runs `prisma migrate deploy` before the server starts,
so restarting on the new image applies its migrations. With `MIGRATE_ON_START=false`,
run `npx prisma migrate deploy` in the backend container yourself, after the new
backend is up, not before: the container carries the migration files, and running
them from an older image applies an older set.

The exception is a one-off data step the changelog calls out under **Changed** as
needing to run before the new code does. The upgrade that ships service-plan origins
is one: `ops:backfill-maintenance-origin` has to land before the reminder scheduler's
first tick (a minute after boot), so it runs from the new image with `run --rm`
between `build`/`pull` and `up -d`:

```bash
docker compose -f deploy/docker-compose.yml run --rm backend \
  npx tsx scripts/maintenance-backfill-origin.ts --all-orgs --apply
```

Running published images instead of building on the server? Swap `build` + `up -d`
for `docker compose -f deploy/docker-compose.prod.yml pull && … up -d`, with `TAG` set to
the release you want. The migration and health-check steps are the same either way.

Every tag publishes `ghcr.io/assettrackhq/fleet-management-platform-routly-backend`,
`-frontend` and `-nginx` for linux/amd64 and linux/arm64, each with an SBOM and a
build-provenance attestation — so you can ask what is inside an image and which
commit produced it without trusting the tag:

```bash
docker buildx imagetools inspect \
  ghcr.io/assettrackhq/fleet-management-platform-routly-backend:v0.1.0

gh attestation verify \
  oci://ghcr.io/assettrackhq/fleet-management-platform-routly-backend:v0.1.0 \
  --repo assettrackhq/fleet-management-platform-routly
```

To build and push your own instead, point `GHCR_REPO` at your registry;
`.github/workflows/release.yml` is the workflow that does it here.

## Detailed Setup

### 1. Server Preparation

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# Install Docker Compose v2
sudo apt install docker-compose-plugin

# Relogin to apply docker group
```

### 2. Clone and Configure

```bash
# Clone repository
cd /opt
sudo git clone https://github.com/assettrackhq/fleet-management-platform-routly.git routly
sudo chown -R $USER:$USER routly
cd routly

# Create environment file (compose reads deploy/.env)
cp deploy/.env.example deploy/.env
```

### 3. Environment Variables

Edit `deploy/.env` with your values:

```bash
# Required — generate strong passwords!
POSTGRES_PASSWORD=<generate-strong-password>
REDIS_PASSWORD=<generate-strong-password>
CLICKHOUSE_PASSWORD=<generate-strong-password>

# Authentication (Better Auth — email + password, invite-only).
# The backend refuses to start on the library's default secret.
BETTER_AUTH_SECRET=<openssl rand -hex 32>
BETTER_AUTH_URL=https://your-domain.com

# Telemetry provider — configure at least one
FLESPI_TOKEN=<your-flespi-token>
FLESPI_WEBHOOK_SECRET=<openssl rand -hex 32>
# TRACCAR_WEBHOOK_SECRET=<openssl rand -hex 32>

# Your domain
CORS_ORIGIN=https://your-domain.com

# Optional: notification email and scheduled report delivery
# SMTP_HOST=smtp.example.com
# SMTP_USER=routly@example.com
# SMTP_PASSWORD=
```

`deploy/docker-compose.prod.yml` runs ClickHouse as the telemetry store. The local
`deploy/docker-compose.yml` defaults to `TELEMETRY_BACKEND=postgres` instead: one fewer
datastore to operate, at the cost of the columnar storage that makes long retention
and high-volume ingest cheap. Postgres is the right default for a fleet in the tens
or low hundreds; ClickHouse earns its keep above that.

### 4. Start Services

```bash
# Start all containers
docker compose -f deploy/docker-compose.prod.yml up -d

# Wait for databases to be healthy
docker compose -f deploy/docker-compose.prod.yml ps

# Check logs if needed
docker compose -f deploy/docker-compose.prod.yml logs -f
```

### 5. Database Setup

PostgreSQL schema is managed by Prisma migrations. The backend container applies
them before the server starts; the first command is only needed with
`MIGRATE_ON_START=false`:

```bash
# Run migrations (already done on start unless MIGRATE_ON_START=false)
docker compose -f deploy/docker-compose.prod.yml exec backend npx prisma migrate deploy

# Install the reference event vocabulary (5 categories, 14 event types).
# Idempotent — re-run it after every upgrade.
docker compose -f deploy/docker-compose.prod.yml exec backend npx tsx prisma/seed-reference.ts

# Verify tables created
docker compose -f deploy/docker-compose.prod.yml exec postgres psql -U routly -d routly -c "\dt"
```

Do **not** run `db:seed` on a real deployment — it loads demo vehicles and telemetry.

The ClickHouse schema has its own step: ClickHouse mounts no init script, and the
numbered files in `deploy/docker/clickhouse/migrations/` are applied only by
`ch:migrate`, on a fresh server and on one that already holds telemetry alike:

```bash
# What is applied and what is pending, changing nothing
docker compose -f deploy/docker-compose.prod.yml exec backend npx tsx scripts/clickhouse-migrate.ts --status

# Apply it
docker compose -f deploy/docker-compose.prod.yml exec backend npx tsx scripts/clickhouse-migrate.ts
```

Idempotent, and safe on every deploy. `routly.telemetry` carries a **90-day
TTL** — the longest period the Fuel screen offers, since those figures are
computed from the raw points on demand — and `routly.latest_position` expires on
the same window, so a decommissioned tracker does not keep a position for ever.
Change both in `deploy/docker/clickhouse/migrations/0001_baseline.sql` (the `{{TTL_DAYS}}` placeholder) before the first
`ch:migrate` if you want a different window. Trips and events are derived at ingest and live in PostgreSQL,
which expires nothing unless `RETENTION_ENABLED` is set.

### 6. Create the First Admin

Sign-up is invite-only, so the first `SUPER_ADMIN` is created from the CLI:

```bash
docker compose -f deploy/docker-compose.prod.yml exec \
  -e ADMIN_EMAIL=you@example.com \
  -e ADMIN_PASSWORD='a-strong-password' \
  -e ADMIN_ORG_SLUG=your-fleet \
  backend npx tsx scripts/create-admin.ts
```

To reset a forgotten password later:

```bash
docker compose -f deploy/docker-compose.prod.yml exec \
  -e ADMIN_EMAIL=you@example.com \
  -e ADMIN_PASSWORD='a-new-password' \
  backend npx tsx scripts/reset-password.ts
```

From there, more users are created in the app under **Setup → Access**.

### Single sign-on (OIDC), optional

Routly speaks OpenID Connect to one identity provider, discovered from its
issuer. Keycloak, Authentik, Zitadel, Okta, Entra ID and Google all work; the
only thing Routly needs is an issuer that publishes
`/.well-known/openid-configuration`.

Register Routly as a confidential client with your provider and give it this
redirect URI, where `<providerId>` is `OIDC_PROVIDER_ID` (default `sso`):

```
https://your-domain.com/api/auth/callback/<providerId>
```

Then set:

```bash
OIDC_ISSUER=https://sso.example.com/realms/fleet
OIDC_CLIENT_ID=routly
OIDC_CLIENT_SECRET=...
# Optional
OIDC_PROVIDER_ID=sso              # also the last segment of the redirect URI
OIDC_PROVIDER_NAME=Acme SSO       # what the sign-in button says
OIDC_SCOPES="openid profile email"
```

A sign-in button appears on the login page as soon as the backend restarts.
Nothing else changes: email and password keep working, and an account signed in
either way is the same account.

**Sign-up stays off by default.** Routly is invite-only and a corporate
directory usually knows everybody in the building rather than everybody with a
truck, so SSO signs in people who already have a Routly account — matched by
email address — and refuses anybody else. Create the accounts under
**Setup → Access** as before. To let the identity provider create them instead:

```bash
OIDC_ALLOW_SIGNUP=true
OIDC_DEFAULT_ORGANIZATION_ID=<the organisation's id>   # required
OIDC_DEFAULT_ROLE=USER                                 # USER, MANAGER or ADMIN
```

The organisation id is required because every query in the product is
tenant-scoped: a user created without one can sign in and then see nothing.
`SUPER_ADMIN` is deliberately not available here — the role that crosses
tenants is not one a redirect from an outside system should be able to hand
out.

A deployment that sets `OIDC_ISSUER` without the client credentials refuses to
boot rather than showing a button that fails at the redirect.

### 7. SSL Setup (Caddy recommended)

Install Caddy for automatic HTTPS:

```bash
# Install Caddy
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install caddy

# Configure Caddy
sudo tee /etc/caddy/Caddyfile << 'EOF'
your-domain.com {
    # Frontend
    reverse_proxy localhost:3000

    # Backend API
    handle_path /api/* {
        reverse_proxy localhost:3001
    }

    # Health check
    handle /health {
        reverse_proxy localhost:3001
    }
}
EOF

# Restart Caddy
sudo systemctl restart caddy
```

An nginx equivalent is in `deploy/docker/nginx/nginx-production.conf`.

The live fleet streams over WebSocket (`GET /v1/fleet/stream`, served as
`/api/v1/fleet/stream`). Caddy proxies the upgrade with no extra configuration;
an nginx in front needs the `Upgrade`/`Connection` headers and a long
`proxy_read_timeout` on that path — the bundled configs carry a dedicated
location for it. Without either, the socket never connects and the app falls
back to polling, which is correct but fifteen seconds stale.

### 8. Configure the Telemetry Webhook

**Flespi:**

1. Streams → Create Stream, type `custom-server`
2. URI: `https://your-domain.com/api/webhook/flespi`
3. Add a custom header `x-webhook-secret: <your FLESPI_WEBHOOK_SECRET>`, or have
   Flespi sign the body and send `x-flespi-signature`

**Traccar:** set `forward.url` to `https://your-domain.com/api/webhook/traccar`
and `forward.header` to `x-webhook-secret: <your TRACCAR_WEBHOOK_SECRET>`.

Then add each device's IMEI as the vehicle's `ident` in Routly. A mismatch there
is the most common reason a device connects but never appears.

`ALLOW_UNAUTHENTICATED_INGEST=true` disables webhook authentication — it is
hard-ignored in production, and is a development convenience only.

## Maintenance

### View Logs
```bash
docker compose -f deploy/docker-compose.prod.yml logs -f backend
docker compose -f deploy/docker-compose.prod.yml logs -f frontend
```

Optional log aggregation (Grafana + Loki):
`docker compose -f deploy/docker-compose.prod.yml --profile observability up -d`.
Grafana lands on port 3002. Set `GRAFANA_ADMIN_PASSWORD` in `deploy/.env` first
(`openssl rand -hex 24`); the Grafana container exits without it.

The backend exposes Prometheus metrics at `/metrics`, and the bundled nginx
refuses `/api/metrics` so they are not public — Prometheus scrapes the backend
directly over the internal network. If you front the API with anything other
than the config in `deploy/docker/nginx/`, set `METRICS_TOKEN` as well: the endpoint is
outside the session guard, and the numbers describe fleet size, traffic shape
and which ingestion stages are failing.

### Alerting

The same `observability` profile brings up Loki's ruler and Alertmanager. Alerts
are defined in `deploy/docker/loki/rules/fake/routly-alerts.yml` — the `fake/` is not a
placeholder, it is the tenant Loki files everything under when `auth_enabled` is
false, and the ruler loads rules from nowhere else.

The rule that matters most is `TelemetryIngestSilent`: no webhook processed in
15 minutes, severity critical. Ingest once stopped for a week without anything
going red, and this is what would have caught it on minute 15.

**Delivery has to be configured and then proved.** Edit the SMTP block and the
`to:` addresses in `deploy/docker/alertmanager/alertmanager.yml` — Alertmanager does
not read environment variables, so this file is the only place those live. Then
fire a test alert and confirm it lands in the inbox:

```bash
docker compose -f deploy/docker-compose.prod.yml --profile observability \
  exec alertmanager amtool --alertmanager.url=http://localhost:9093 \
  alert add TestAlert severity=critical --annotation=summary="delivery test"
```

Alertmanager is bound to `127.0.0.1:9093`: it has no authentication, and anyone
who reaches it can silence every alert.

### Watching ingest from outside

`GET /health/ingest` reports how long telemetry has been silent and returns 503
past `INGEST_STALE_AFTER_SECONDS` (default 900). Point an **off-host** uptime
check at it. The Loki rules cover "the app is up but no data is arriving"; they
cannot report the host going away, because they go away with it — which is the
one failure mode this whole section exists to catch.

### Update Application
```bash
# Pull latest images
docker compose -f deploy/docker-compose.prod.yml pull

# Restart with new images (the backend applies new Postgres migrations as it starts)
docker compose -f deploy/docker-compose.prod.yml up -d

# Move the ClickHouse schema forward, and pick up new event types
docker compose -f deploy/docker-compose.prod.yml exec backend npx tsx scripts/clickhouse-migrate.ts
docker compose -f deploy/docker-compose.prod.yml exec backend npx tsx prisma/seed-reference.ts
```

Both are idempotent and belong in whatever runs your deploy. This repository
ships CI (`.github/workflows/ci.yml`) but no deploy workflow — where and how this
is deployed is yours to decide, so the commands above are the whole contract.
For the full upgrade-and-rollback sequence, see
[`docs/runbooks/release.md`](./runbooks/release.md).

### Backups

Two scripts, `scripts/backup.sh` and `scripts/restore.sh`. They are a pair: the
Infrastructure workflow (`.github/workflows/infra.yml`) runs a real restore from a
real archive, so the two cannot drift apart unnoticed. It is started by hand —
run it before a release and after touching either script.

```bash
# One archive, printed on stdout so a wrapper can capture the path.
./scripts/backup.sh                      # Postgres only
./scripts/backup.sh --with-clickhouse    # and the raw telemetry
make backup CLICKHOUSE=1                 # the same thing
```

An archive is a `.tar` holding the Postgres dump (`pg_dump` custom format),
optionally the telemetry, and a `manifest.json` saying what is inside and what
it hashes to. A `.sha256` sits beside it, and the restore refuses an archive
that does not match it — a truncated file is the usual way a backup fails, and
it should fail at the check rather than halfway through the database.

You need either `pg_dump` on the host or a running `postgres` container; the
script finds whichever it has. Force the choice with `BACKUP_PG_MODE=local` or
`=docker` on a machine that has both.

| Variable | Default | What it does |
|---|---|---|
| `BACKUP_DIR` | `./backups` | where archives are written |
| `BACKUP_RETENTION_DAYS` | `14` | prune older archives; `0` keeps everything |
| `BACKUP_GPG_RECIPIENT` | off | encrypt the archive to a public key |
| `BACKUP_REMOTE` | off | copy offsite with `rclone` or the `aws` CLI |
| `BACKUP_PG_MODE` | detected | `local` or `docker` |

**What is not in the archive, on purpose.** Redis is a cache and a rate-limit
counter — losing it costs one cold start. ClickHouse's `latest_position` is a
materialised view that refills itself from the telemetry inserts. The
ClickHouse *schema* comes from `ch:migrate`, not from the dump, so a restore
onto a new machine runs that first.

#### Restoring

Destructive, and it says so: every table in the dump is dropped and recreated,
and it asks you to type the database name before it does. Stop the backend
first.

```bash
docker compose -f deploy/docker-compose.prod.yml stop backend

# On a fresh machine, create the ClickHouse schema before loading rows into it.
pnpm --filter @routly/backend ch:migrate

./scripts/restore.sh backups/routly-backup-20260922T031700Z.tar --with-clickhouse
# make restore FILE=backups/routly-backup-20260922T031700Z.tar

docker compose -f deploy/docker-compose.prod.yml start backend
```

#### Running it nightly

`scripts/systemd/` has a unit and a timer. Copy both, point them at wherever
the repository lives, and enable the timer:

```bash
sudo cp scripts/systemd/routly-backup.* /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now routly-backup.timer

systemctl list-timers routly-backup      # when it next runs
journalctl -u routly-backup -n 50        # how the last one went
```

Then do the part everyone skips: restore one of those archives onto a scratch
database and see the fleet come back. A backup you have never restored from is
a folder of files. The drill schedule lives in
[`docs/runbooks/backup-restore.md`](./runbooks/backup-restore.md).

#### When the fleet gets big

`pg_dump` reads the whole database in one transaction, and the telemetry dump
streams one table through one HTTP response. That is fine into the tens of
gigabytes and wrong beyond it. At that size use `pgBackRest` or WAL archiving
for Postgres and `clickhouse-backup` for the telemetry — both do incremental
snapshots and point-in-time recovery, which these scripts do not.

### Health Checks
```bash
# All services
docker compose -f deploy/docker-compose.prod.yml ps

# Backend
curl http://localhost:3001/health          # full check
curl http://localhost:3001/health/live     # liveness
curl http://localhost:3001/health/ready    # readiness

# ClickHouse
docker compose -f deploy/docker-compose.prod.yml exec clickhouse clickhouse-client -q "SELECT count() FROM routly.telemetry"
```

## Troubleshooting

Step-by-step runbooks for the common incidents live in
[`docs/runbooks/`](./runbooks/) — start there at 3am, not here.

| Symptom | Runbook |
|---|---|
| Container won't start, API unhealthy (a backend that exits immediately is usually a missing `BETTER_AUTH_SECRET` — compose fails fast on it by design) | [`backend-down.md`](./runbooks/backend-down.md) |
| Database connection issues, migration failures (`migrate reset` deletes data — a dev command, not a recovery step) | [`postgres-down.md`](./runbooks/postgres-down.md) |
| Webhook not receiving data (provider log first — a 401 there is authentication, not a Routly problem; then secret, route, IMEI-vs-`ident`) | [`ingest-silent.md`](./runbooks/ingest-silent.md) |

### API docs return 404 in production

That is deliberate. Swagger UI and the OpenAPI spec are disabled unless you set
`ENABLE_API_DOCS=true`, since they enumerate every route and schema.

## Architecture

```
Internet
    │
    ▼
┌─────────┐
│  Caddy  │ :443 (HTTPS)
└────┬────┘
     │
     ├──────────────────┐
     ▼                  ▼
┌─────────┐       ┌─────────┐
│Frontend │       │ Backend │
│  :3000  │       │  :3001  │
└─────────┘       └────┬────┘
                       │
     ┌─────────────────┼─────────────────┐
     ▼                 ▼                 ▼
┌──────────┐    ┌───────────┐    ┌───────────┐
│PostgreSQL│    │ClickHouse │    │   Redis   │
│  :5432   │    │   :8123   │    │   :6379   │
│ metadata │    │ telemetry │    │state/cache│
│ + events │    │           │    │           │
└──────────┘    └───────────┘    └───────────┘
```

Both app containers publish only on `127.0.0.1`, so the reverse proxy is the only
route in.

## Support

- GitHub Issues: https://github.com/assettrackhq/fleet-management-platform-routly/issues
- README.md for what the project is and how to run it locally
