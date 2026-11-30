---
title: "Project structure"
description: "A map of the monorepo: what each top-level directory contains and how they depend on each other."
sidebar_position: 4
---

# Project structure

## Top-level map

| Directory | What it is |
|---|---|
| `apps/backend/` | Fastify 5 API server; see [Architecture overview](../architecture/overview.md) |
| `apps/frontend/` | Vite + React 19 web app with TanStack Router |
| `apps/admin/` | Admin console for SUPER_ADMIN, a second Vite app |
| `apps/mobile/` | Expo (React Native) app; `app/` is the expo-router tree, `src/` the code, `docs/` its own docs |
| `apps/docs/` | This documentation site (Docusaurus) |
| `packages/` | Shared packages; see [Package: @routly/shared](../packages/shared.md). `packages/config/biome/` holds the GritQL lint plugins for the design-system rules |
| `deploy/` | Everything that runs the stack: the compose files, `Makefile`, `.env.example`, service configs under `deploy/docker/` (`nginx`, `postgres`, `clickhouse`, `prometheus`, `loki`, `promtail`, `grafana`, `alertmanager`) and admin console shipping (`ship-admin.sh`, its nginx config) |
| `docs/` | The deployment guide, operator runbooks, specs, and the screenshots and demo recording the README reuses |
| `scripts/` | Repo scripts: backups, toolchain and boundary checks, demo recording |
| `.github/` | Workflows, issue templates, CODEOWNERS, and the contributing, security and conduct policies |
| `.githooks/` | Pre-commit hook, installed by `pnpm install` |

Workspace members are listed in `pnpm-workspace.yaml`: `apps/*` (backend, frontend, admin, mobile, docs) and `packages/*`. Turbo in `turbo.json` orders `build` before dependents and before `type-check` and `test`.

## Backend layout

`apps/backend/src/` holds `app.ts` (builds the Fastify instance), `plugins.ts` (registers plugins), and `routes.ts` (registers route folders). Underneath: `plugins/` for cross-cutting Fastify plugins and timers, `routes/` with one folder per area, `services/` for business logic, `lib/` for `rbac`, `crypto`, openapi helpers and the logger, plus `schemas/`, `types/`, `utils/` and `constants/`. `apps/backend/prisma/` holds `schema.prisma`, migrations and the seed scripts; `apps/backend/scripts/` holds the `ops:*` operator tools such as `create-admin.ts`.

## Frontend layout

`apps/frontend/src/app/` holds one folder per screen with `page.tsx` as the entry; `routes/` is the TanStack Router file tree with lazy splits; shared UI lives in `components/`; `lib/api` is the SDK adapter layer. `hooks/` holds global hooks, `i18n/` the locale tables, `providers/` the context providers, `styles/` the CSS. The console mirrors this at smaller scale: `apps/admin/src/` has `components/`, `routes/`, `lib/`, `hooks/` and `providers/`.

## Dependency direction

`scripts/check-boundaries.mjs` enforces the layering in CI (run it with `pnpm boundaries`):

| Rule | Meaning |
|---|---|
| UI kit stays auth-free | `packages/ui` never imports `better-auth` or `@routly/auth` |
| Apps never reach into each other | No app imports another app's files or `@routly/<app>` package |
| No `dist` deep imports | Nobody imports built output by path (except `maplibre-gl/dist`) |
| Shared stays dependency-free | `packages/shared` never imports apps or sibling packages |
| Mobile keeps its own auth | Mobile never imports the web `@routly/auth` factory |

## Generated and built files

| File | How to regenerate |
|---|---|
| `packages/sdk/openapi.json` | `pnpm openapi` (backend boots in test mode, no database needed) |
| `packages/sdk/src/schema.ts` | `pnpm sdk:generate`; `pnpm contract` does both at once |
| `routeTree.gen.ts` (frontend, admin) | `pnpm routes:generate` (`tsr generate`) in that app |
| `dist/` in any workspace package | That package's `build` script; Turbo builds dependencies first |

`packages/sdk/openapi.json` and the SDK schema are checked by CI: if they differ from what the server generates, the build fails.

## Source files

- `pnpm-workspace.yaml`
- `README.md`
- `.github/CONTRIBUTING.md`
- `turbo.json`
- `scripts/check-boundaries.mjs`
- `apps/backend/src/app.ts`
- `apps/backend/src/plugins.ts`
- `apps/backend/src/routes.ts`

## Related

- [Monorepo and tooling](../development/monorepo-and-tooling.md)
- [Architecture overview](../architecture/overview.md)
- [Packages](../packages/shared.md)
