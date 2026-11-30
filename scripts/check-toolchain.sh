#!/usr/bin/env bash
#
# One Node, one pnpm, named in several files that cannot import each other.
#
# .nvmrc is what a contributor's `nvm use` and CI's setup-node both read, and
# package.json's `packageManager` is what corepack reads. The Dockerfiles can
# read neither: a `FROM` line has to carry a literal, and pnpm is installed before
# package.json is in the image. So they repeat both values, and nothing but this
# script notices when a bump misses one.
#
# Only the Node images are checked: deploy/docker/nginx/Dockerfile is nginx-alpine and
# carries no Node runtime, so there is nothing to drift there.
#
# Run it yourself with `pnpm check:toolchain`; CI runs it before anything slow.
set -euo pipefail

cd "$(dirname "$0")/.."

DOCKERFILES=(apps/backend/Dockerfile apps/frontend/Dockerfile)
status=0

node_version=$(tr -d '[:space:]' < .nvmrc)
pnpm_version=$(node -p "require('./package.json').packageManager.split('@')[1]")

if ! mismatched=$(grep -n '^FROM node:' "${DOCKERFILES[@]}" | grep -v "node:${node_version}-"); then
  mismatched=''
fi
if [ -n "$mismatched" ]; then
  echo "Base images disagree with .nvmrc (node ${node_version}):"
  echo "$mismatched"
  status=1
fi

if ! mismatched=$(grep -n 'npm install -g pnpm@' "${DOCKERFILES[@]}" | grep -v "pnpm@${pnpm_version}$"); then
  mismatched=''
fi
if [ -n "$mismatched" ]; then
  echo "pnpm installs disagree with packageManager (pnpm ${pnpm_version}):"
  echo "$mismatched"
  status=1
fi

if [ "$status" -eq 0 ]; then
  echo "Toolchain consistent: node ${node_version}, pnpm ${pnpm_version}"
fi

exit "$status"
