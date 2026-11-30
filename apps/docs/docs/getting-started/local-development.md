---
title: "Local development"
description: "Run the backend, web app, admin console and mobile app from source."
sidebar_position: 3
---

# Local development

## Prerequisites

Node.js 26 (`nvm use` reads `.nvmrc`), pnpm 9 (`corepack enable` reads `packageManager`, currently 9.15.0), and Docker for the databases. `engines` in the root `package.json` pins the majors (`>=26 <27`, `>=9 <10`). If the versions drift between `.nvmrc`, `engines` and the Dockerfiles, `pnpm check:toolchain` fails.

## Install and build shared packages

Run `pnpm install`. Workspace packages resolve to `dist`, and Turbo wires `build` before `type-check` and `test` through `dependsOn: ^build`. If types or tests complain about a missing `dist` on a fresh checkout, run `pnpm build` first and retry.

## Databases

```bash
make -C deploy dev   # or: docker compose -f deploy/docker-compose.dev.yml up -d
```

This starts Postgres on `localhost:5432` (`routly` / `routly_dev` / `routly`) and Redis on `localhost:6379` with no password. ClickHouse is opt-in: add `--profile clickhouse` for ports `8123` and `9000`.

Then configure the backend, apply the schema and install the reference event vocabulary. The server and the Prisma CLI both read `apps/backend/.env`, whose example already points at these databases:

```bash
cp apps/backend/.env.example apps/backend/.env
pnpm --filter @routly/backend exec prisma migrate deploy
pnpm --filter @routly/backend db:seed:reference
```

`db:seed:reference` upserts event categories and types by slug and touches nothing else, so it is safe to repeat. `db:seed` instead wipes operator-created rows and inserts demo data; it refuses against `NODE_ENV=production` unless `ALLOW_DESTRUCTIVE_SEED=1` is set.

## Backend

Run `cd apps/backend && pnpm dev` (`tsx watch` on `src/index.ts`, port 3001). API docs are at `/docs` (always on in development; in production only with `ENABLE_API_DOCS=true`). `LOG_PRETTY` defaults to pretty output outside production.

## Web app and admin console

```bash
cd apps/frontend && pnpm dev   # http://localhost:3000
cd apps/admin && pnpm dev      # http://localhost:3100
```

Both proxy `/api` to `http://localhost:3001` and strip the prefix. The admin proxy reads `BACKEND_URL` when the backend is elsewhere. To work without signing in, set `VITE_DISABLE_AUTH=1` (frontend) and `SKIP_AUTH=true` (backend); both are ignored when `NODE_ENV=production`. Both apps regenerate their router tree with `pnpm routes:generate` (`tsr generate`, writes `routeTree.gen.ts`).

## Mobile

Full procedure: [Mobile setup](../mobile/setup.md). The one thing to know early: `EXPO_PUBLIC_API_URL` is inlined when the JS bundle is built. Without it the app falls back to localhost and fails to connect from a device.

## Everyday loop

Type-check, lint and tests run per package through Turbo; [Commands](../development/commands.md) lists them and [Testing](../development/testing.md) explains the suites. After changing a backend route, run `pnpm contract` to regenerate `packages/sdk/openapi.json` and `packages/sdk/src/schema.ts`; see [The OpenAPI contract](../api/contract.md).

## Troubleshooting

`pnpm check:toolchain` fails: the Node or pnpm version in one of `.nvmrc`, `package.json` `engines` or the Dockerfiles disagrees with the rest. Migrations or the dev server cannot connect: the dev databases are not up (`make -C deploy dev`). Auth bypass does nothing in production: `VITE_DISABLE_AUTH` and `SKIP_AUTH` are ignored when `NODE_ENV=production`.

## Source files

- `.github/CONTRIBUTING.md`
- `README.md`
- `deploy/Makefile`
- `deploy/docker-compose.dev.yml`
- `apps/backend/.env.example`
- `apps/frontend/.env.example`
- `apps/admin/.env.example`
- `apps/mobile/.env.example`
- `.nvmrc`
- `package.json`
- `turbo.json`
- `scripts/check-toolchain.sh`
- `apps/frontend/vite.config.ts`
- `apps/admin/vite.config.ts`
- `apps/backend/package.json`
- `apps/backend/prisma/seed-reference.ts`
- `apps/backend/prisma/seed.ts`

## Related

- [Commands](../development/commands.md)
- [Testing](../development/testing.md)
- [The OpenAPI contract](../api/contract.md)
- [Mobile setup](../mobile/setup.md)
- [Project structure](./project-structure.md)
