#!/usr/bin/env bash
#
# Wipe both databases and rebuild them from the current schemas.
#
# This destroys everything: organisations, users, vehicles, trips, telemetry.
# It exists for the period before the product carries data anyone would miss —
# a clean slate is cheaper than a migration path for schemas still moving.
#
# ClickHouse gets a fresh volume rather than a DROP, because its init script
# only runs on an empty data directory. The schema is then applied by
# `scripts/clickhouse-migrate.ts` further down — which is also how a deployment
# that keeps its data is brought up to date, so this script is the clean-slate
# path, not the only one.
#
# Run it on the server, from the deployment directory:
#
#   cd /opt/routly && CONFIRM=yes bash apps/backend/scripts/reset-database.sh
#
set -euo pipefail

COMPOSE_FILE="${COMPOSE_FILE:-deploy/docker-compose.prod.yml}"
CONFIRM="${CONFIRM:-}"

if [[ "$CONFIRM" != "yes" ]]; then
  echo "This deletes all data in Postgres and ClickHouse."
  echo "Re-run with CONFIRM=yes if that is what you want."
  exit 1
fi

compose() { docker compose -f "$COMPOSE_FILE" "$@"; }

echo "==> Taking the application down (databases stay up)"
compose stop backend frontend || true

echo "==> Dropping and recreating the Postgres database"
DB_USER="$(compose exec -T postgres printenv POSTGRES_USER | tr -d '\r')"
DB_NAME="$(compose exec -T postgres printenv POSTGRES_DB | tr -d '\r')"
compose exec -T postgres psql -U "$DB_USER" -d postgres \
  -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$DB_NAME' AND pid <> pg_backend_pid();" \
  -c "DROP DATABASE IF EXISTS \"$DB_NAME\";" \
  -c "CREATE DATABASE \"$DB_NAME\" OWNER \"$DB_USER\";"

echo "==> Recreating ClickHouse from an empty volume"
# Ask the running container which volume it is on, rather than assembling the
# name from the directory: `docker compose -p` and COMPOSE_PROJECT_NAME both
# change the prefix, and a guess that misses removes nothing and leaves the old
# data in place — with the script reporting success.
CH_CONTAINER="$(compose ps -q clickhouse || true)"
CH_VOLUME=""
if [[ -n "$CH_CONTAINER" ]]; then
  CH_VOLUME="$(docker inspect "$CH_CONTAINER" \
    --format '{{range .Mounts}}{{if eq .Destination "/var/lib/clickhouse"}}{{.Name}}{{end}}{{end}}' \
    2>/dev/null || true)"
fi
compose stop clickhouse
compose rm -f -v clickhouse
if [[ -n "$CH_VOLUME" ]]; then
  docker volume rm -f "$CH_VOLUME"
else
  echo "    ClickHouse was not running; falling back to the default volume name"
  docker volume rm -f routly_clickhouse_data 2>/dev/null || true
fi
compose up -d clickhouse

echo "==> Waiting for ClickHouse to answer"
for _ in $(seq 60); do
  if compose exec -T clickhouse clickhouse-client -q "SELECT 1" >/dev/null 2>&1; then break; fi
  sleep 2
done
compose exec -T clickhouse clickhouse-client -q "SHOW TABLES FROM routly"

echo "==> Bringing the application back and applying the schema"
compose up -d backend frontend

echo "==> Waiting for the backend container to accept commands"
for _ in $(seq 60); do
  if compose exec -T backend node -e 'process.exit(0)' >/dev/null 2>&1; then break; fi
  sleep 2
done

compose exec -T backend npx prisma migrate deploy
compose exec -T backend npx tsx scripts/clickhouse-migrate.ts
compose exec -T backend npx tsx prisma/seed-reference.ts

ADMIN_EMAIL="${ADMIN_EMAIL:-}"
if [[ -n "$ADMIN_EMAIL" ]]; then
  echo "==> Creating the first administrator"
  # Generated here and written to a file only root can read. It is never echoed
  # to the terminal, so it cannot end up in a scrollback or a CI log.
  ADMIN_PASSWORD="$(openssl rand -base64 24)"
  compose exec -T \
    -e ADMIN_EMAIL="$ADMIN_EMAIL" \
    -e ADMIN_PASSWORD="$ADMIN_PASSWORD" \
    -e ADMIN_ORG_SLUG="${ADMIN_ORG_SLUG:-default}" \
    backend npx tsx scripts/create-admin.ts
  umask 077
  printf 'email: %s\npassword: %s\n' "$ADMIN_EMAIL" "$ADMIN_PASSWORD" > ./admin-credentials.txt
  echo "    credentials written to $PWD/admin-credentials.txt (mode 600)"
fi

echo
echo "Done. Both databases hold nothing but the event vocabulary."
if [[ -z "$ADMIN_EMAIL" ]]; then
  echo "No administrator was created. Re-run with ADMIN_EMAIL=you@example.com to make one."
fi
