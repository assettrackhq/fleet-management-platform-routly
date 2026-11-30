# Shared plumbing for backup.sh and restore.sh.
#
# Sourced, never executed. Its whole job is to answer two questions the same way
# for both scripts: where is the database, and which client binary can reach it.
#
# Two ways in, because self-hosters split into two camps. Someone with a
# PostgreSQL client on the host talks to it directly; someone whose only
# Postgres is the one in docker compose runs the same binary inside that
# container. The dump either way is the same bytes, which is what makes the
# restore drill in CI mean anything for both.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BACKUP_DIR="${BACKUP_DIR:-$REPO_ROOT/backups}"
COMPOSE_FILE="${COMPOSE_FILE:-$REPO_ROOT/deploy/docker-compose.prod.yml}"
ARCHIVE_PREFIX="routly-backup"

log() { printf '[%s] %s\n' "$(date -u '+%H:%M:%S')" "$*" >&2; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }

# Read KEY=VALUE out of a .env without sourcing it.
#
# Sourcing would execute whatever is in the file, and a backup script running
# from cron as root is the last place to do that. Only plain assignments are
# taken, and anything already exported wins — an operator who set a variable on
# the command line meant it.
load_env_file() {
  local file="$1" line key value
  [ -f "$file" ] || return 0

  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      ''|'#'*) continue ;;
      *=*) ;;
      *) continue ;;
    esac
    key="${line%%=*}"
    key="${key#export }"
    [[ "$key" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || continue
    [ -n "${!key:-}" ] && continue

    value="${line#*=}"
    value="${value%\"}"; value="${value#\"}"
    value="${value%\'}"; value="${value#\'}"
    export "$key=$value"
  done < "$file"
}

# How to reach Postgres: `local` for a client on this machine, `docker` for the
# compose container. Forced with BACKUP_PG_MODE when the guess is wrong — a
# machine that has both, and wants the container's data rather than its own.
resolve_postgres_mode() {
  if [ -n "${BACKUP_PG_MODE:-}" ]; then
    PG_MODE="$BACKUP_PG_MODE"
  elif command -v pg_dump >/dev/null 2>&1 && [ -n "${DATABASE_URL:-}${PGHOST:-}" ]; then
    PG_MODE="local"
  elif docker compose -f "$COMPOSE_FILE" ps --status running postgres 2>/dev/null | grep -q postgres; then
    PG_MODE="docker"
  elif command -v pg_dump >/dev/null 2>&1; then
    PG_MODE="local"
  else
    die "no pg_dump on PATH and no running postgres container — set BACKUP_PG_MODE or install postgresql-client"
  fi

  case "$PG_MODE" in
    local|docker) ;;
    *) die "BACKUP_PG_MODE must be 'local' or 'docker', got '$PG_MODE'" ;;
  esac
  log "postgres: $PG_MODE"
}

# Run a libpq client (pg_dump, pg_restore, psql) against the fleet database.
#
# stdin and stdout pass through, so callers pipe. In local mode DATABASE_URL is
# used when set; otherwise libpq reads PGHOST/PGUSER/PGPASSWORD/PGDATABASE from
# the environment, which sidesteps having to URL-encode a password. In docker
# mode the connection is the container's own socket, where the official image
# trusts local connections.
routly_pg() {
  local bin="$1"; shift

  if [ "$PG_MODE" = "docker" ]; then
    docker compose -f "$COMPOSE_FILE" exec -T \
      -e "PGPASSWORD=${POSTGRES_PASSWORD:-}" postgres \
      "$bin" -U "${POSTGRES_USER:-routly}" -d "${POSTGRES_DB:-routly}" "$@"
  elif [ -n "${DATABASE_URL:-}" ]; then
    "$bin" -d "$DATABASE_URL" "$@"
  else
    PGHOST="${PGHOST:-${POSTGRES_HOST:-localhost}}" \
    PGPORT="${PGPORT:-${POSTGRES_PORT:-5432}}" \
    PGUSER="${PGUSER:-${POSTGRES_USER:-routly}}" \
    PGPASSWORD="${PGPASSWORD:-${POSTGRES_PASSWORD:-}}" \
    PGDATABASE="${PGDATABASE:-${POSTGRES_DB:-routly}}" \
      "$bin" "$@"
  fi
}

# Where ClickHouse answers HTTP.
#
# `localhost:8123` is right for a machine that publishes the port and wrong for
# every deployment that does not — docker-compose.prod.yml keeps 8123 inside the
# network, which is the safe default and the common case. Asking Docker for the
# container's address covers it without making an operator hand-write a URL, and
# without opening the port to get a backup out.
resolve_clickhouse_url() {
  [ -n "${CLICKHOUSE_URL:-}" ] && return 0

  if curl --fail --silent --max-time 2 "http://localhost:8123/ping" >/dev/null 2>&1; then
    CLICKHOUSE_URL="http://localhost:8123"
  else
    local container addresses
    container="$(docker compose -f "$COMPOSE_FILE" ps -q clickhouse 2>/dev/null | head -1)"
    [ -n "$container" ] || die "no CLICKHOUSE_URL, nothing on localhost:8123, and no clickhouse container to ask"

    # The first network it is on: a compose service has exactly one unless
    # somebody went out of their way, and its bridge address is routable from
    # the host whether or not a port was published. Taking the first word with
    # parameter expansion rather than awk, because everything in this file runs
    # under `set -u` and `$1` inside an awk program is a trap.
    addresses="$(docker inspect -f "{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}" "$container")"
    addresses="${addresses%% *}"
    [ -n "$addresses" ] || die "the clickhouse container has no address to reach it on"
    CLICKHOUSE_URL="http://$addresses:8123"
  fi

  export CLICKHOUSE_URL
  log "clickhouse: $CLICKHOUSE_URL"
}

# ClickHouse over HTTP, so no client binary has to exist anywhere.
clickhouse_query() {
  local query="$1"; shift
  curl --fail --silent --show-error \
    --user "${CLICKHOUSE_USER:-default}:${CLICKHOUSE_PASSWORD:-}" \
    --data-binary "$query" \
    "${CLICKHOUSE_URL}/" "$@"
}

# Which database is actually being dumped or written to.
#
# Not a cosmetic detail: it goes in the manifest, and it is what restore.sh
# makes the operator type before it drops anything. Taking the last path
# segment of DATABASE_URL is not enough — a URL can carry `?schema=public`, or
# a socket path in `?host=/tmp/pg`, and both end in a `/`.
target_database() {
  local rest
  if [ "${PG_MODE:-}" = "docker" ]; then
    printf '%s' "${POSTGRES_DB:-routly}"
  elif [ -n "${DATABASE_URL:-}" ]; then
    rest="${DATABASE_URL%%\?*}"
    printf '%s' "${rest##*/}"
  else
    printf '%s' "${PGDATABASE:-${POSTGRES_DB:-routly}}"
  fi
}

sha256_of() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1
  else shasum -a 256 "$1" | cut -d' ' -f1; fi
}

bytes_of() { wc -c < "$1" | tr -d ' '; }
