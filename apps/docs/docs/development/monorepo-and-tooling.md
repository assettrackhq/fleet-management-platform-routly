---
title: "Monorepo and tooling"
description: "pnpm workspaces, Turborepo, Biome, knip and the import boundary checks."
sidebar_position: 1
---

# Monorepo and tooling

One repository holds the backend, three clients and the shared packages. `pnpm-workspace.yaml` lists the members: `apps/*` (backend, frontend, admin, mobile and this docs site) and `packages/*`. Cross-package imports use `workspace:*`, so they resolve to the local checkout rather than the registry.

Node is `>=26 <27` and pnpm is `>=9 <10`, with `pnpm@9.15.0` pinned in `packageManager`. `nvm use` reads `.nvmrc` for the same Node that CI and the Dockerfiles build on.

## Workspace layout

| Member | What it is |
|---|---|
| `apps/backend/` | Fastify API, imports `@routly/shared` and the two telematics packages from their built `dist` |
| `apps/frontend/`, `apps/admin/` | Vite web apps, import `@routly/ui` from source rather than from `dist` |
| `apps/mobile/` | Expo app against the same API, with response types from `@routly/sdk` |
| `packages/sdk`, `packages/mocks` | Ship from `./dist/index.js` (see their `main` fields) |
| `packages/ui`, `packages/auth` | Consumed as source |
| `packages/config` | Ships the shared `tsconfig.base.json` and nothing else |

## Task graph

`turbo.json` defines the task graph. `build` depends on `^build`, so dependencies build first, and writes `dist/**`, `build/**` and `.docusaurus/**`. `dev` is persistent and uncached. `start` depends on `build`, and both `type-check` and `test` depend on `^build`, which is why CI builds workspace dependencies before checking anything. `.env` is a global dependency, so changing it invalidates cached tasks.

## Format and lint

`biome.json` configures formatting and linting once for the whole workspace: 2-space indent, single quotes, semicolons, `es5` trailing commas, width 100, `lf` endings. The lint preset is `recommended`, plus `noExplicitAny` and `noConsole` as warnings (`warn` and `error` logging allowed) and hook rules `useHookAtTopLevel` and `useExhaustiveDependencies`.

The file-size rule `noExcessiveLinesPerFile` warns above 300 lines with blank lines skipped. Tests, anything under `test/` or `seed/`, and the `i18n/locales` tables are exempt. The project target stays 200 lines; see [Code style](./code-style.md).

## Design-system lint rules

Three GritQL plugins in `packages/config/biome/` enforce the visual rules no built-in rule covers: no raw Tailwind palette shades, no arbitrary radius values, no `rounded-full` lozenges. They apply to `apps/admin/`, `apps/frontend/` and `packages/` only; `apps/mobile/` keeps its own radius scale. Details are on the [Design system](./design-system.md) page.

## Dead code

`knip.json` configures dead-code detection per workspace, with entry points declared for each package. It runs as `pnpm knip` and is local-only for now: it reports findings on a clean tree, so CI does not gate on it. Fix or explicitly ignore a finding before opening the PR.

## Import boundaries

`pnpm boundaries` runs two scripts. `scripts/check-boundaries.mjs` enforces layering the package manager cannot see: the UI kit stays auth-free, apps never reach into each other, no `/dist/` deep imports (except `maplibre-gl/dist/`), no unscoped `routly-sdk` name, `shared` stays dependency-free of apps, and mobile keeps its own auth instead of `@routly/auth`.

`scripts/check-endpoints.mjs` runs in the same command. It reads every `/v1/...` literal out of the mobile and admin hand transports and the mocks handlers, and checks each one exists in `packages/sdk/openapi.json`. A typo compiles and then 404s at runtime; this is what catches it.

## Toolchain and licences

`pnpm check:toolchain` compares the Node version in both Dockerfiles against `.nvmrc` and the pnpm version against `packageManager`. The nginx image carries no Node runtime and is excluded. CI runs it before anything slow.

`pnpm check:licenses` reads the resolved tree and fails on anything outside the permissive allow-list. Run it with `--self-test` first to prove the checker itself still rejects. Both gates run in the Security workflow.

## Commit hooks and secrets

`pnpm install` points Git at `.githooks/` through the `prepare` script. The pre-commit hook runs `biome check` over staged files only: check, not rewrite. Skip it once with `git commit --no-verify`. It does not run types, tests or secret scans.

Secret scanning happens in CI via gitleaks. A value that only looks like a credential is cheaper to rename than to exempt; a committed false positive goes in `.gitleaksignore` with the reason beside it. The full policy, including the audit and override rules, is in `.github/CONTRIBUTING.md`.

## Source files

- `pnpm-workspace.yaml`
- `package.json`
- `turbo.json`
- `biome.json`
- `knip.json`
- `scripts/check-boundaries.mjs`
- `scripts/check-endpoints.mjs`
- `scripts/check-toolchain.sh`
- `scripts/check-licenses.mjs`

## Related

- [Commands](./commands.md)
- [Code style](./code-style.md)
- [Project structure](../getting-started/project-structure.md)
