# Backend Dockerfile - Multi-stage build for Fastify with monorepo support

# Stage 1: Build the workspace packages the backend imports
#
# Each of them devDepends on @routly/config (workspace:*) and its tsconfig
# extends @routly/config/tsconfig.base.json, which `tsup --dts` needs. Installing
# inside one package alone therefore fails with ERR_PNPM_WORKSPACE_PKG_NOT_FOUND,
# so the stage reconstructs a minimal workspace: the workspace manifest plus the
# config package, with the install run from the root.
#
# All three are built here, not just @routly/shared. fleet-telematics-analytics
# and fleet-telematics-store are `workspace:*` dependencies too and both resolve
# to ./dist/index.js, so leaving them out failed the install in stage 2 with the
# very error this comment describes.
FROM node:26-alpine AS shared-builder
RUN apk add --no-cache libc6-compat
WORKDIR /app

RUN npm install -g pnpm@9.15.0

COPY pnpm-workspace.yaml ./
COPY packages/config ./packages/config
COPY packages/shared/package.json ./packages/shared/
COPY packages/shared/src ./packages/shared/src
COPY packages/shared/tsconfig.json ./packages/shared/
COPY packages/fleet-telematics-analytics/package.json ./packages/fleet-telematics-analytics/
COPY packages/fleet-telematics-analytics/src ./packages/fleet-telematics-analytics/src
COPY packages/fleet-telematics-analytics/tsconfig.json ./packages/fleet-telematics-analytics/
COPY packages/fleet-telematics-store/package.json ./packages/fleet-telematics-store/
COPY packages/fleet-telematics-store/src ./packages/fleet-telematics-store/src
COPY packages/fleet-telematics-store/tsconfig.json ./packages/fleet-telematics-store/

# --ignore-scripts: `postinstall` runs `prisma generate`, which needs a schema
# this stage has not copied yet. The build stage runs it where the schema is.
RUN pnpm install --ignore-scripts

RUN pnpm --filter @routly/shared --filter fleet-telematics-analytics --filter fleet-telematics-store build

# Stage 2: Install backend dependencies
FROM node:26-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

RUN npm install -g pnpm@9.15.0

# apps/backend/tsconfig.json extends @routly/config/tsconfig.base.json, which tsup
# reads at build time, so the config package must be a resolvable workspace
# member here. @routly/shared is different: it is built in stage 1 and copied
# into node_modules as a plain directory, so its workspace link is stripped.
COPY pnpm-workspace.yaml ./
COPY packages/config ./packages/config
COPY apps/backend/package.json ./

# Every workspace dependency built in stage 1 is dropped from the manifest and
# copied into node_modules as a plain directory below. @routly/config is the one
# that stays a real workspace member, because tsup resolves its tsconfig.
RUN sed -i -E '/"(@routly\/shared|fleet-telematics-analytics|fleet-telematics-store)": "workspace:\*",/d' package.json
RUN pnpm install --ignore-scripts

# Stage 3: Build backend
FROM node:26-alpine AS builder
WORKDIR /app

RUN npm install -g pnpm@9.15.0

# Copy dependencies. node_modules/@routly/config is a workspace symlink into
# packages/config, so that directory has to come along or the link dangles and
# the tsconfig `extends` fails.
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/config ./packages/config

# Copy the built workspace packages into node_modules
COPY --from=shared-builder /app/packages/shared/dist ./node_modules/@routly/shared/dist
COPY --from=shared-builder /app/packages/shared/package.json ./node_modules/@routly/shared/
COPY --from=shared-builder /app/packages/fleet-telematics-analytics/dist ./node_modules/fleet-telematics-analytics/dist
COPY --from=shared-builder /app/packages/fleet-telematics-analytics/package.json ./node_modules/fleet-telematics-analytics/
COPY --from=shared-builder /app/packages/fleet-telematics-store/dist ./node_modules/fleet-telematics-store/dist
COPY --from=shared-builder /app/packages/fleet-telematics-store/package.json ./node_modules/fleet-telematics-store/

# Copy backend source
COPY apps/backend .

# The ClickHouse schema, which lives outside the backend package because Docker
# Compose mounts it into the ClickHouse container too. `ch:migrate` reads it from
# here at deploy time, so it has to come along.
COPY deploy/docker/clickhouse ./docker/clickhouse

# Generate Prisma client
RUN npx prisma generate

# Build the application
RUN npm run build

# Stage 4: Runner
FROM node:26-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 fastify

# Create uploads directory with proper permissions
RUN mkdir -p /app/uploads/logos && chown -R fastify:nodejs /app/uploads
# Private maintenance attachments (STORAGE_DIR defaults to <cwd>/storage).
# Created here so the named volume mounted over it starts owned by the app user.
RUN mkdir -p /app/storage && chown -R fastify:nodejs /app/storage

# Copy built application
COPY --from=builder --chown=fastify:nodejs /app/dist ./dist
COPY --from=builder --chown=fastify:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=fastify:nodejs /app/package.json ./
COPY --from=builder --chown=fastify:nodejs /app/prisma ./prisma
# Prisma 7 reads the connection URL from here, not from schema.prisma, and the
# deploy step runs `prisma migrate deploy` inside this image — without it the
# CLI has no datasource and migrations never run.
COPY --from=builder --chown=fastify:nodejs /app/prisma.config.ts ./prisma.config.ts
# The other half of the deploy step. `ch:migrate` moves an existing ClickHouse
# forward — the init scripts only ever touch an empty data directory — so it
# needs this directory and the SQL it reads. Everything in `scripts/` that
# imports from `src/` is a development tool and will not run here; see
# prisma/client.ts for where that line is drawn.
COPY --from=builder --chown=fastify:nodejs /app/scripts ./scripts
COPY --from=builder --chown=fastify:nodejs /app/docker/clickhouse ./docker/clickhouse

# Applies the schema before the server starts; see the script for the switch.
COPY --chown=fastify:nodejs --chmod=755 apps/backend/docker-entrypoint.sh ./docker-entrypoint.sh

USER fastify

EXPOSE 3001

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "dist/index.js"]
