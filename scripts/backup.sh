#!/usr/bin/env bash
#
# Back up a Routly deployment.
#
#   ./scripts/backup.sh [--with-clickhouse] [--out DIR]
#
# Produces one archive per run — the Postgres dump, optionally the raw telemetry
# from ClickHouse, and a manifest naming what is inside and what it hashes to —
# plus a .sha256 beside it. The path is printed on stdout and nothing else is,
# so cron and wrappers can capture it.
#
# What is NOT in here, deliberately: Redis (a cache and a rate-limit counter —
# losing it costs one cold start), ClickHouse's derived tables (the materialised
# view rebuilds from telemetry), and uploaded files, which this deployment does
# not have. Restoring is `scripts/restore.sh`, and the Infrastructure workflow
# (.github/workflows/infra.yml, run by hand) does a real restore so the pair
# cannot rot apart unnoticed.
#
# Environment, all optional:
#   BACKUP_DIR              where archives go            (default ./backups)
#   BACKUP_RETENTION_DAYS   prune older archives         (default 14, 0 = keep)
#   BACKUP_PG_MODE          local | docker               (default: detected)
#   BACKUP_GPG_RECIPIENT    encrypt the archive to a key (default: off)
#   BACKUP_REMOTE           rclone/s3 destination        (default: off)
#   COMPOSE_FILE            for docker mode  (default deploy/docker-compose.prod.yml)

source "$(dirname "${BASH_SOURCE[0]}")/lib/backup-common.sh"

WITH_CLICKHOUSE="${BACKUP_CLICKHOUSE:-false}"

while [ $# -gt 0 ]; do
  case "$1" in
    --with-clickhouse) WITH_CLICKHOUSE=true ;;
    --out) BACKUP_DIR="${2:?--out needs a directory}"; shift ;;
    -h|--help) sed -n '2,26p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) die "unknown argument '$1' (try --help)" ;;
  esac
  shift
done

# deploy/.env is the one compose reads; a checkout set up before deploy/
# existed keeps it at the root, which fills in whatever deploy/.env leaves out.
load_env_file "$REPO_ROOT/deploy/.env"
load_env_file "$REPO_ROOT/.env"
resolve_postgres_mode

STAMP="$(date -u '+%Y%m%dT%H%M%SZ')"
STAGE="$BACKUP_DIR/.staging-$STAMP"
ARCHIVE="$BACKUP_DIR/$ARCHIVE_PREFIX-$STAMP.tar"
mkdir -p "$STAGE"
trap 'rm -rf "$STAGE"' EXIT

# --no-owner --no-privileges: the roles on the machine being restored onto are
# rarely the roles that were dumped, and without these every GRANT and every
# ALTER OWNER in the dump is an error the operator has to read past.
# Custom format, not plain SQL: it is compressed, and pg_restore can work
# through it selectively when only one table is wanted back.
log "dumping postgres"
routly_pg pg_dump --format=custom --no-owner --no-privileges > "$STAGE/postgres.dump"
log "postgres: $(bytes_of "$STAGE/postgres.dump") bytes"

CLICKHOUSE_ROWS=0
if [ "$WITH_CLICKHOUSE" = "true" ]; then
  # Native format, which is ClickHouse's own on-disk encoding — it round-trips
  # every type exactly, where CSV would quietly reshape DateTime64 and enums.
  # Ceiling: this streams the whole table through one HTTP response. A fleet
  # with years of telemetry wants clickhouse-backup and its incremental
  # snapshots instead; this is here so a small deployment has something at all.
  resolve_clickhouse_url
  log "dumping clickhouse telemetry"
  CLICKHOUSE_ROWS="$(clickhouse_query \
    "SELECT count() FROM ${CLICKHOUSE_DATABASE:-routly}.telemetry" | tr -d '[:space:]')"
  clickhouse_query \
    "SELECT * FROM ${CLICKHOUSE_DATABASE:-routly}.telemetry FORMAT Native" \
    | gzip -c > "$STAGE/telemetry.native.gz"
  log "clickhouse: $CLICKHOUSE_ROWS rows, $(bytes_of "$STAGE/telemetry.native.gz") bytes"
fi

cat > "$STAGE/manifest.json" <<JSON
{
  "createdAt": "$(date -u '+%Y-%m-%dT%H:%M:%SZ')",
  "host": "$(hostname)",
  "postgres": {
    "database": "$(target_database)",
    "file": "postgres.dump",
    "format": "custom",
    "bytes": $(bytes_of "$STAGE/postgres.dump"),
    "sha256": "$(sha256_of "$STAGE/postgres.dump")"
  },
  "clickhouse": $(
    if [ "$WITH_CLICKHOUSE" = "true" ]; then
      printf '{ "database": "%s", "table": "telemetry", "file": "telemetry.native.gz", "rows": %s, "sha256": "%s" }' \
        "${CLICKHOUSE_DATABASE:-routly}" "$CLICKHOUSE_ROWS" "$(sha256_of "$STAGE/telemetry.native.gz")"
    else
      printf 'null'
    fi
  )
}
JSON

# Stored, not compressed: pg_dump's custom format and the gzipped telemetry are
# already compressed, so a second pass would spend minutes to save nothing.
tar -cf "$ARCHIVE" -C "$STAGE" .
sha256_of "$ARCHIVE" > "$ARCHIVE.sha256"

if [ -n "${BACKUP_GPG_RECIPIENT:-}" ]; then
  command -v gpg >/dev/null 2>&1 || die "BACKUP_GPG_RECIPIENT is set but gpg is not installed"
  log "encrypting to $BACKUP_GPG_RECIPIENT"
  gpg --batch --yes --encrypt --recipient "$BACKUP_GPG_RECIPIENT" --output "$ARCHIVE.gpg" "$ARCHIVE"
  rm -f "$ARCHIVE" "$ARCHIVE.sha256"
  ARCHIVE="$ARCHIVE.gpg"
  sha256_of "$ARCHIVE" > "$ARCHIVE.sha256"
fi

RETENTION="${BACKUP_RETENTION_DAYS:-14}"
if [ "$RETENTION" -gt 0 ] 2>/dev/null; then
  # -mtime +N is "older than N days", which is what a retention window means.
  removed=$(find "$BACKUP_DIR" -maxdepth 1 -type f -name "$ARCHIVE_PREFIX-*" \
    -mtime "+$RETENTION" -print -delete | wc -l | tr -d ' ')
  [ "$removed" -gt 0 ] && log "pruned $removed archive(s) older than $RETENTION days"
fi

if [ -n "${BACKUP_REMOTE:-}" ]; then
  log "copying offsite to $BACKUP_REMOTE"
  if command -v rclone >/dev/null 2>&1; then
    rclone copy "$ARCHIVE" "$BACKUP_REMOTE" && rclone copy "$ARCHIVE.sha256" "$BACKUP_REMOTE"
  elif command -v aws >/dev/null 2>&1 && [ "${BACKUP_REMOTE#s3://}" != "$BACKUP_REMOTE" ]; then
    aws s3 cp "$ARCHIVE" "$BACKUP_REMOTE/" && aws s3 cp "$ARCHIVE.sha256" "$BACKUP_REMOTE/"
  else
    die "BACKUP_REMOTE is set but neither rclone nor the aws CLI is installed"
  fi
fi

log "done"
printf '%s\n' "$ARCHIVE"
