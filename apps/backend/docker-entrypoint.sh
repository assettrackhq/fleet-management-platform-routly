#!/bin/sh
# Applies the Postgres schema, then starts the server.
#
# `prisma migrate deploy` takes a Postgres advisory lock, so replicas that start
# together migrate one after another and the later ones find nothing to apply.
# A failed migration stops the container instead of serving a half-built schema.
# Set MIGRATE_ON_START=false where migrations run as a separate deploy step.
set -e

if [ "${MIGRATE_ON_START:-true}" != "false" ]; then
  echo "Applying database migrations"
  node_modules/.bin/prisma migrate deploy
fi

exec "$@"
