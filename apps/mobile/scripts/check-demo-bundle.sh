#!/bin/sh
# Is this build a demo build?
#
# Answers it from the archive rather than from the command that produced it,
# which is the only answer worth having: a binary built without the demo
# switched on looks exactly like one that has it. The seeded
# vehicles and the handlers are bundled either way, so searching for a vehicle
# name proves nothing — `BUILD_FLAVOUR` in `src/mocks/index.ts` is the one
# string that differs, and Hermes keeps string literals in its string table.
#
# Usage: scripts/check-demo-bundle.sh [path to .app or .jsbundle]
set -eu

TARGET="${1:-ios/release/Routly.xcarchive/Products/Applications/Routly.app}"
if [ -d "$TARGET" ]; then
  BUNDLE="$TARGET/main.jsbundle"
else
  BUNDLE="$TARGET"
fi

if [ ! -f "$BUNDLE" ]; then
  echo "no bundle at $BUNDLE" >&2
  exit 2
fi

if strings "$BUNDLE" | grep -q 'routly-build-demo'; then
  echo "demo build — the seeded fleet is what it opens on"
elif strings "$BUNDLE" | grep -q 'routly-build-live'; then
  echo "live build — EXPO_PUBLIC_DEMO was not set, this talks to a real backend" >&2
  exit 1
else
  echo "neither marker found in $BUNDLE: built before the marker existed, or not a Routly bundle" >&2
  exit 3
fi
