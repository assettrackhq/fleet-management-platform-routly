---
title: "Database changes and seeding"
description: "Change the Prisma schema, write a migration, seed reference and demo data."
sidebar_position: 10
---

# Database changes and seeding

Postgres holds the domain data through Prisma; ClickHouse holds telemetry through versioned SQL files. Change each one the way its own tooling expects, and keep the baselines in step.

## Changing the schema

1. Edit `apps/backend/prisma/schema.prisma`.
2. SQL Prisma cannot express (partial indexes, CHECKs, exclusion constraints) goes in `apps/backend/prisma/sql/*.sql`.
3. Run `pnpm db:baseline` to regenerate the single `00000000000000_baseline` migration, review the diff, then `pnpm db:reset` to rebuild your dev database from it. Until the first release there is no migration chain; `pnpm test` fails on a stale baseline.
4. Regenerate the client with `pnpm db:generate` when the shape changes.

A migration that fails to apply leaves the database half-moved. On failure, read the error, fix the schema or the migration, and re-run; never hand-edit the `_prisma_migrations` history to skip it.

## Keeping CI green

CI applies the migrations to a test database, then diffs the live schema against `schema.prisma` and fails on anything but an empty migration. Schema and migrations must describe the same database: a column that exists only in one of them breaks either fresh installs or existing ones. Run the same two commands locally before pushing.

## ClickHouse changes

A change is one new `NNNN_short_name.sql` file under `deploy/docker/clickhouse/migrations/`. There is no init script to keep in step: a fresh server is built from `0001_baseline.sql` and every later file, in order. Write the TTL as `{{TTL_DAYS}}`; the runner fills it in (90 days, or 7 in dev). Never edit a file that has shipped.

Apply with `pnpm --filter @routly/backend ch:migrate` (`--status` shows pending first). The runner is idempotent: applied versions are recorded in `routly.schema_migrations` and skipped, and an empty server starts from the baseline like any other. Statements split on `;`, so keep semicolons out of string literals.

## Seeding

| Script | Job | Safety |
|---|---|---|
| `db:seed:reference` | Event types only, upserted by slug | Safe to run twice, safe against production |
| `db:seed` | Full demo fleet: organisations, users, groups, vehicles, drivers, events | Destructive: clears tables first |
| `db:seed-events` | Events-only variant | Same caution as the full seed |

The full seed refuses to run with `NODE_ENV=production` unless `ALLOW_DESTRUCTIVE_SEED=1` is set. Never run it against real data: it deletes before it creates. Seed modules live under `apps/backend/prisma/seed/`.

## Resetting

`make -C deploy db-reset` runs `docker compose down -v` and deletes every database volume. It is the way back to a clean pair of databases, followed by migrate plus the seed of choice.

## Source files

- `apps/backend/prisma/schema.prisma`
- `apps/backend/prisma/seed.ts`
- `apps/backend/prisma/seed-reference.ts`
- `apps/backend/prisma/seed-events-only.ts`
- `apps/backend/prisma/seed/`
- `apps/backend/package.json`
- `deploy/docker/clickhouse/migrations/README.md`
- `.github/workflows/ci.yml`

## Related

- [Database migrations](../self-hosting/database-migrations.md)
- [Storage](../architecture/storage.md)
