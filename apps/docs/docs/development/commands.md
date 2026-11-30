---
title: "Commands"
description: "Every root script and Makefile target and what it does."
sidebar_position: 2
---

# Commands

Run workspace-wide commands from the repository root with pnpm. Per-package commands use `pnpm --filter <name>`, for example `pnpm --filter @routly/backend test`. Every name below was read from the `scripts` field it is listed under; anything not listed there does not exist.

## Root scripts

| Command | What it runs | When to use it |
|---|---|---|
| `pnpm dev` / `build` / `start` | `turbo run` over the workspace | Daily development, full build, built output |
| `pnpm format` / `format:check` | Biome write / Biome CI check | Before opening a PR; CI runs `format:check` |
| `pnpm lint` | Biome lint only | Quick local feedback; not the CI gate |
| `pnpm boundaries` | Boundary plus endpoint checks | After changing imports or API paths |
| `pnpm knip` | Dead code and unused dependencies | Local cleanup; CI runs it too |
| `pnpm type-check` / `test` | Turbo across packages | Before pushing |
| `pnpm version:set x.y.z` | Sync one version into every `package.json` | Releasing |
| `pnpm check:toolchain` / `check:licenses` | Node/pnpm agreement / licence gate | After bumps; CI runs both |
| `pnpm db:generate` / `db:baseline` / `db:reset` / `db:deploy` | Prisma generate / regenerate the baseline migration / drop and rebuild the dev database / migrate deploy on the backend | Schema work |
| `pnpm ch:migrate` | ClickHouse migrations | Telemetry schema work |
| `pnpm openapi` / `openapi:check` | Regenerate / verify the OpenAPI document | After changing a route |
| `pnpm sdk:generate` | Client types from `packages/sdk/openapi.json` | After changing a route |
| `pnpm contract` | `openapi` plus `sdk:generate` | Any route change, in the same PR |
| `pnpm docs:dev` / `docs:build` | Docusaurus start / build | Editing this site |
| `pnpm docker:up` / `docker:down` | Full stack in Docker | Production-like runs |
| `pnpm record:demo` | Re-record `docs/assets/demo.webp` from the demo build | Demo maintenance |
| `pnpm clean` | Turbo clean plus `node_modules` removal | Starting over |

## Per-package scripts

Backend (`@routly/backend`): `dev` serves with watch; `build` and `start` produce and run `dist/index.js`; `test` runs unit tests and `test:integration` the serial integration suite; `db:seed`, `db:seed-events` and `db:seed:reference` load demo, events-only and reference data; `ops:*` scripts cover admin creation, password reset, Flespi sync, vehicle cleanup, ident updates, vehicle checks, trip backfill, device registration and telemetry replay.

Frontend (`@routly/frontend`): `dev` serves the app, `dev:demo` serves it in demo mode against MSW fixtures; `routes:generate` regenerates the TanStack route tree; `build:demo` builds the demo bundle; `deploy:demo` builds and publishes to Cloudflare Pages.

Admin (`@routly/admin`): `dev`, `build`, `preview`, `routes:generate`, `test`, `type-check`, `clean`. There is no demo mode; the console talks to a real backend.

Mobile (`@routly/mobile`): `start`, `android`, `ios`, `web`, `prebuild`; `demo` and `demo:ios` start with demo data; `lint`, `type-check`, `test`, `build:icons`.

SDK (`@routly/sdk`): `generate` rebuilds `src/schema.ts` from `packages/sdk/openapi.json`; `build`, `dev`, `type-check`, `test`. Mocks (`@routly/mocks`): `build`, `dev`, `type-check`, `test`. Tokens (`@routly/tokens`): `build` regenerates `tokens.json`, `test` runs the generator with `--check`.

## Make targets

`make -C deploy help` lists every target. `dev` starts the databases only (Postgres and Redis; ClickHouse is opt-in behind the `clickhouse` compose profile), `dev-down` and `dev-logs` stop and follow them. `up`, `down`, `restart`, `logs`, `ps` manage the full Docker stack; `build`, `prod-build`, `prod-up`, `prod-pull` cover production images. Database helpers: `db-reset` deletes all volumes, `db-shell`, `db-clickhouse` and `db-redis` open shells, `backup` and `restore` wrap the archive scripts, `health` probes the backend and frontend through nginx, the only published port.

:::warning[Data loss]
`make -C deploy db-reset` deletes every database volume. There is no prompt and no undo.
:::

## Before you push

1. `pnpm format:check`
2. `pnpm type-check`
3. `pnpm test`
4. `pnpm boundaries`
5. `pnpm contract` if a route changed shape, and commit the regenerated files

The pull request template asks for the same list. CI repeats all of it, plus the integration suite and the migration drift check.

## Source files

- `package.json`
- `apps/backend/package.json`
- `apps/frontend/package.json`
- `apps/admin/package.json`
- `apps/mobile/package.json`
- `packages/sdk/package.json`
- `packages/mocks/package.json`
- `packages/tokens/package.json`
- `apps/docs/package.json`
- `deploy/Makefile`

## Related

- [Testing](./testing.md)
- [Scripts](../reference/scripts.md)
