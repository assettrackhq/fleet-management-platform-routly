#!/usr/bin/env bash
#
# Restore a Routly deployment from an archive made by scripts/backup.sh.
#
#   ./scripts/restore.sh backups/routly-backup-20260922T131500Z.tar [--yes]
#
# Destructive: every table the dump contains is dropped and recreated, so
# anything written since the backup is gone. It asks before doing that unless
# --yes is passed, which is what cron and the CI drill use.
#
# The checksum is verified before the database is touched. A truncated archive
# — the usual way a backup fails — is then a refusal rather than a half-restored
# fleet.
#
# Stop the backend first. Restoring under a running server means writes land in
# tables that are about to be dropped, and Prisma's connection pool will spend
# the restore reconnecting.
#
# Options:
#   --yes               do not ask
#   --with-clickhouse   also load telemetry.native.gz, if the archive has it
#
# ClickHouse note: the schema is not in the archive. Run `pnpm ch:migrate`
# first — it creates the database, the tables and the materialised view — then
# restore, which only inserts rows.

source "$(dirname "${BASH_SOURCE[0]}")/lib/backup-common.sh"

ARCHIVE=""
ASSUME_YES=false
WITH_CLICKHOUSE=false

while [ $# -gt 0 ]; do
  case "$1" in
    --yes|-y) ASSUME_YES=true ;;
    --with-clickhouse) WITH_CLICKHOUSE=true ;;
    -h|--help) sed -n '2,27p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    -*) die "unknown option '$1' (try --help)" ;;
    *) ARCHIVE="$1" ;;
  esac
  shift
done

[ -n "$ARCHIVE" ] || die "which archive? (try --help)"
[ -f "$ARCHIVE" ] || die "no such file: $ARCHIVE"

# deploy/.env is the one compose reads; a checkout set up before deploy/
# existed keeps it at the root, which fills in whatever deploy/.env leaves out.
load_env_file "$REPO_ROOT/deploy/.env"
load_env_file "$REPO_ROOT/.env"
resolve_postgres_mode

if [ -f "$ARCHIVE.sha256" ]; then
  log "verifying checksum"
  [ "$(sha256_of "$ARCHIVE")" = "$(tr -d '[:space:]' < "$ARCHIVE.sha256")" ] \
    || die "checksum mismatch — this archive is damaged, do not restore from it"
else
  log "warning: no $ARCHIVE.sha256 beside the archive, cannot verify it"
fi

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

if [ "${ARCHIVE%.gpg}" != "$ARCHIVE" ]; then
  command -v gpg >/dev/null 2>&1 || die "this archive is encrypted but gpg is not installed"
  log "decrypting"
  gpg --batch --quiet --decrypt "$ARCHIVE" > "$WORK/archive.tar"
  tar -xf "$WORK/archive.tar" -C "$WORK"
  rm -f "$WORK/archive.tar"
else
  tar -xf "$ARCHIVE" -C "$WORK"
fi

[ -f "$WORK/postgres.dump" ] || die "archive has no postgres.dump — is it a Routly backup?"

TARGET="$(target_database)"

if [ -f "$WORK/manifest.json" ]; then
  log "archive contents:"
  sed 's/^/    /' "$WORK/manifest.json" >&2
fi

if [ "$ASSUME_YES" != "true" ]; then
  printf '\nThis DROPS and rewrites every table in "%s" (%s mode).\nType the database name to continue: ' \
    "$TARGET" "$PG_MODE" >&2
  read -r answer
  [ "$answer" = "$TARGET" ] || die "aborted"
fi

# --clean --if-exists so a restore onto a live database works rather than
# colliding with every existing object; --no-owner to match how it was dumped.
log "restoring postgres into $TARGET"
if ! routly_pg pg_restore --clean --if-exists --no-owner --no-privileges \
     < "$WORK/postgres.dump" 2> "$WORK/restore.log"; then
  tail -20 "$WORK/restore.log" >&2
  die "pg_restore failed — see the lines above"
fi
ignored="$(grep -ci 'error' "$WORK/restore.log" || true)"
if [ "${ignored:-0}" -gt 0 ]; then
  log "pg_restore ignored ${ignored} error(s):"
  grep -i 'error' "$WORK/restore.log" | head -5 >&2
fi

if [ "$WITH_CLICKHOUSE" = "true" ]; then
  [ -f "$WORK/telemetry.native.gz" ] || die "--with-clickhouse, but this archive has no telemetry"
  resolve_clickhouse_url
  db="${CLICKHOUSE_DATABASE:-routly}"
  log "loading telemetry into clickhouse"
  # Appends rather than replaces: telemetry is an immutable log, and the table
  # is a ReplacingMergeTree ordered by (ident, timestamp), so a point that is
  # already there collapses at merge instead of doubling the track. The
  # materialised view fires on these inserts too, which is what refills
  # latest_position — that table is not in the archive for exactly that reason.
  gunzip -c "$WORK/telemetry.native.gz" \
    | curl --fail --silent --show-error \
        --user "${CLICKHOUSE_USER:-default}:${CLICKHOUSE_PASSWORD:-}" \
        --data-binary @- \
        "${CLICKHOUSE_URL}/?query=INSERT%20INTO%20$db.telemetry%20FORMAT%20Native"
  log "telemetry: $(clickhouse_query "SELECT count() FROM $db.telemetry" | tr -d '[:space:]') rows now"
fi

log "done — start the backend again"
