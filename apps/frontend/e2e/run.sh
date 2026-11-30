#!/usr/bin/env bash
# Builds the demo, serves it, runs the form smoke, stops the server.
set -uo pipefail
cd "$(dirname "$0")/.."
pnpm build:demo >/dev/null || exit 1
pnpm exec vite preview --mode demo --port 4173 --strictPort >/dev/null 2>&1 &
server=$!
trap 'kill $server 2>/dev/null' EXIT
until curl -fs -o /dev/null http://localhost:4173/; do sleep 0.5; done
node e2e/forms.mjs
