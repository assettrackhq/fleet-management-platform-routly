---
title: "Testing"
description: "Unit and integration tests per workspace, what they need and how CI runs them."
sidebar_position: 3
---

# Testing

`pnpm test` runs the unit suites across the workspace through Turbo, which depends on `^build` first. Tests live next to the code in `*.test.ts` and `*.test.tsx` files, plus `__tests__` and `test/` directories, and all of those are exempt from the file-size rule. Run one package with `pnpm --filter <name> test`.

## Unit tests

The backend unit config includes `src/**/*.test.ts` and excludes `src/test/integration/**`: integration files build the full app and share one database, so they never run in the parallel unit pass. The unit timeout is 20 seconds for both tests and hooks, sized for a loaded CI runner rather than a laptop.

The frontend config runs in `jsdom` with `globals` and `vitest.setup.ts`, and enforces coverage thresholds (statements 40, branches 50, functions 24, lines 38) as a ratchet against the measured values. `@routly/ui` and `@routly/mobile` have their own vitest configs; the mobile suite passes with no tests.

## Integration tests

Run them with `RUN_INTEGRATION_TESTS=true pnpm --filter @routly/backend test:integration`. They build the full Fastify app and share one Postgres plus Redis plus ClickHouse, so the config sets `fileParallelism: false` with a 60-second hook timeout. They run against `TEST_DATABASE_URL` or `DATABASE_URL` with `NODE_ENV=test`.

They need the services running: `make -C deploy dev` provides Postgres and Redis, with ClickHouse behind the opt-in compose profile. The config pins `SKIP_ADMIN_CHECK` to `false` because a developer `.env` carrying the dev bypass would otherwise turn the RBAC guards under test into no-ops.

Suites cover RBAC, drivers and assignments, geofences, alerts, accumulators, the interval engine, webhooks, Postgres-backed telemetry and partner contracts, with helpers under `src/test/integration/support/`. `groups.test.ts` is the smallest complete example to copy.

## Frontend and UI tests

Frontend tests use Testing Library on `jsdom` with network calls answered by `@routly/mocks/node`, the MSW server build of the shared fixtures. UI package tests run under `packages/ui/vitest.config.ts`. Keep new components auth-free so they stay usable from both entries; the boundary check enforces it.

## Contract and boundary tests

Three checks keep the API honest. `packages/mocks/src/contract.test.ts` and `handlers.contract.test.ts` verify the demo fixtures against the contract. `apps/backend/src/test/integration/responseContracts.test.ts` verifies real responses. `pnpm boundaries` checks every hand-written `/v1/...` literal in the mobile and admin transports against `packages/sdk/openapi.json`. CI additionally fails when `schema.prisma` drifts from the migrations.

## CI

The quality job runs format check, boundaries, the contract check, type-check, unit tests and build. The integration job applies the migrations to a test database, runs the drift check, then the serial suite. The Infrastructure workflow, run by hand, builds the container images and drills backup and restore. See [CI and workflows](./ci-and-workflows.md).

## Source files

- `apps/backend/vitest.config.ts`
- `apps/backend/vitest.integration.config.ts`
- `apps/backend/src/test/integration/`
- `apps/frontend/vitest.config.ts`
- `packages/mocks/src/contract.test.ts`
- `.github/workflows/ci.yml`
- `.github/workflows/infra.yml`

## Related

- [Commands](./commands.md)
- [CI and workflows](./ci-and-workflows.md)
- [Local development](../getting-started/local-development.md)
