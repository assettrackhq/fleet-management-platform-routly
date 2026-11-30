#!/usr/bin/env bash
#
# Ship the admin console to the host that serves it, by hand.
#
# `.github/workflows/deploy-admin.yml` is what normally does this, on a push to
# main that touches the console. This is the same sequence for when it cannot —
# no deploy credentials in the repository yet, Actions stopped, or a rollback
# that should not wait for a build.
#
#   ROUTLY_HOST=<host> ./deploy/ship-admin.sh             ship origin/main
#   ROUTLY_HOST=<host> ./deploy/ship-admin.sh --rollback  put the previous bundle back
#
# Where it ships is the environment's to say; nothing here names a machine:
#
#   ROUTLY_HOST        required. The host that serves the console.
#   ROUTLY_USER        login on that host (default root).
#   ROUTLY_SSH         the command that opens a session, split on spaces
#                      (default `ssh`; `tailscale ssh` for a tailnet host).
#   ROUTLY_ADMIN_ROOT  the directory nginx serves (default /var/www/admin.routly.app).
#   ROUTLY_ADMIN_URL   the public address, for the checks after the copy
#                      (default https://admin.routly.app).
#
# Three deliberate choices, carried over from the script this replaces:
#
# - The source is `git archive origin/main`, never the working tree. Sessions
#   share this checkout and a tarball of the working tree ships whatever anyone
#   has half-written.
# - nginx serves the bundle from disk rather than from a container. The vhost is
#   already written that way, the console is 660 kB of static files, and a
#   container would add an image, a registry push and a compose service to
#   deliver them.
# - The previous bundle is kept beside the new one. There is no image tag to go
#   back to here, so the copy is the rollback.

set -euo pipefail

HOST="${ROUTLY_HOST:?Set ROUTLY_HOST to the host that serves the admin console (see deploy/README.md)}"
read -r -a SSH_COMMAND <<< "${ROUTLY_SSH:-ssh}"
SSH=("${SSH_COMMAND[@]}" "${ROUTLY_USER:-root}@$HOST")
ROOT="${ROUTLY_ADMIN_ROOT:-/var/www/admin.routly.app}"
URL="${ROUTLY_ADMIN_URL:-https://admin.routly.app}"
# A directory of its own per run: a fixed name in a shared /tmp would extract
# somebody else's archive and silently deploy their tree.
WORK="$(mktemp -d "${TMPDIR:-/tmp}/routly-admin.XXXXXX")"
BUILD="$WORK/build"
BUNDLE="$WORK/dist.tgz"

log() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }

# One run at a time. A directory is the lock because macOS has no `flock`, and
# refusing beats queueing: whoever is waiting wants to know a deploy is in flight.
LOCK="${TMPDIR:-/tmp}/routly-admin-ship.lock"
if ! mkdir "$LOCK" 2>/dev/null; then
  echo "Another ./deploy/ship-admin.sh is running (lock: $LOCK). Wait for it, or remove the lock if it died." >&2
  rm -rf "$WORK"
  exit 69
fi
trap 'rmdir "$LOCK" 2>/dev/null || true; rm -rf "$WORK"' EXIT

if [ "${1:-}" = "--rollback" ]; then
  log "Rolling back $HOST to the previous bundle"
  "${SSH[@]}" "set -e
    previous=\$(ls -1d $ROOT.bak-* 2>/dev/null | sort | tail -1)
    [ -n \"\$previous\" ] || { echo 'No $ROOT.bak-* to roll back to' >&2; exit 1; }
    echo \"Restoring \$previous\"
    rm -rf $ROOT.rollback-from && cp -a $ROOT $ROOT.rollback-from
    find $ROOT -mindepth 1 -delete && cp -a \"\$previous\"/. $ROOT/ && chown -R www-data:www-data $ROOT"
  curl -fsS -o /dev/null -w "$URL/ %{http_code}\n" "$URL/"
  exit 0
fi

git fetch --quiet origin main
sha="$(git rev-parse --short origin/main)"

log "Building origin/main ($sha) on this machine"
rm -rf "$BUILD" && mkdir -p "$BUILD"
git archive --format=tar origin/main | tar x -C "$BUILD"
(
  cd "$BUILD"
  pnpm install --frozen-lockfile --silent
  pnpm --filter "@routly/admin^..." build
  pnpm --filter @routly/admin routes:generate
  pnpm --filter @routly/admin type-check
  pnpm --filter @routly/admin test
  pnpm --filter @routly/admin build
)
printf '%s\n' "$sha" > "$BUILD/admin/dist/build-sha.txt"

log "Copying the bundle to $HOST"
# COPYFILE_DISABLE, or macOS writes a ._ AppleDouble beside every real file and
# nginx serves them as if they were assets — the bundle this replaced had five.
# --no-xattrs for the same reason one step further in: bsdtar otherwise writes a
# provenance header per file that GNU tar on the server reports it cannot read.
COPYFILE_DISABLE=1 tar --no-xattrs -czf "$BUNDLE" -C "$BUILD/admin/dist" .
stamp="$(date +%Y%m%d-%H%M%S)"
"${SSH[@]}" "set -e
  remote=\$(mktemp)
  trap 'rm -f \"\$remote\"' EXIT
  cat > \"\$remote\"
  rm -rf $ROOT.bak-$stamp && cp -a $ROOT $ROOT.bak-$stamp
  # A glob would not match a dotfile: ._ AppleDoubles written by a macOS tar
  # survive every deploy after it, because each one globs past them and the
  # next backup carries them forward.
  find $ROOT -mindepth 1 -delete && tar xzf \"\$remote\" -C $ROOT
  chown -R www-data:www-data $ROOT
  # Keep the three most recent, so a rollback has somewhere to go and /var does
  # not fill up with nine months of bundles.
  ls -1dt $ROOT.bak-* 2>/dev/null | tail -n +4 | xargs -r rm -rf" < "$BUNDLE"

log "Verifying"
curl -fsS -o /dev/null -w "$URL/  %{http_code}\n" "$URL/"
live="$(curl -fsS --max-time 15 "$URL/build-sha.txt" | tr -d '[:space:]')"
[ "$live" = "$sha" ] || { echo "Published $sha but the site reports '$live'" >&2; exit 1; }
curl -fsS -o /dev/null -w "$URL/api/health  %{http_code}\n" "$URL/api/health"

log "Done — the console at $sha"
