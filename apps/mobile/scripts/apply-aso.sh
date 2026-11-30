#!/usr/bin/env bash
#
# Push the App Store listing metadata in metadata/appstore/ to App Store
# Connect, for every locale at once.
#
# Two uploads, because the two halves live on different records: the name and
# subtitle belong to the app info, the keywords to a particular App Store
# version. Uploading creates a locale that does not exist yet, which is the
# only way to add one from the CLI — `localizations update` refuses.
#
# Idempotent: run it again after editing any .strings file.
#
#   ./scripts/apply-aso.sh            # push
#   ./scripts/apply-aso.sh --dry-run  # validate the files, change nothing
#
set -euo pipefail

APP_ID="${ASC_APP_ID:-6805120191}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DRY_RUN=()
[[ "${1:-}" == "--dry-run" ]] && DRY_RUN=(--dry-run)

# The version the keywords hang off: the one still being prepared, or the
# newest if none is.
VERSION_ID="$(asc versions list --app "$APP_ID" --output json \
  | python3 -c '
import sys, json
versions = json.load(sys.stdin)["data"]
prepare = [v for v in versions if v["attributes"]["appStoreState"] == "PREPARE_FOR_SUBMISSION"]
print((prepare or versions)[0]["id"])')"

echo "app     $APP_ID"
echo "version $VERSION_ID"
echo

echo "== name and subtitle =="
asc localizations upload --app "$APP_ID" --type app-info \
  --path "$HERE/metadata/appstore/app-info" ${DRY_RUN[@]+"${DRY_RUN[@]}"} --output table

echo
echo "== keywords =="
asc localizations upload --version "$VERSION_ID" \
  --path "$HERE/metadata/appstore/version" ${DRY_RUN[@]+"${DRY_RUN[@]}"} --output table
