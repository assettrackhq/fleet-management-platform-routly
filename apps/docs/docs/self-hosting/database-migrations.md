---
title: "Database migrations"
description: "Apply and verify Prisma migrations and the ClickHouse schema."
sidebar_position: 8
---

# Database migrations

Two datastores, two migration paths. Both are idempotent and both run on every deploy.

## Postgres

The backend container runs `prisma migrate deploy` before the server starts, so pulling a new image and restarting applies its migrations. The migration takes a Postgres advisory lock: replicas that start together migrate one after another, and a failed migration stops the container instead of serving a half-built schema. Set `MIGRATE_ON_START=false` to turn it off where migrations run as a separate deploy step, and run it by hand:

```bash
docker compose -f deploy/docker-compose.prod.yml exec backend npx prisma migrate deploy
```

Run it after the new backend is up, not before: the container carries the migration files, so an older image applies an older set. Until the first release the history is one generated migration, `00000000000000_baseline`; it is rebuilt whenever the schema changes, so a deployment from before a rebuild is reset, not upgraded. After the first release the baseline is frozen and later changes are new numbered migrations. CI checks the schema still matches the migrations.

## Reference vocabulary

```bash
docker compose -f deploy/docker-compose.prod.yml exec backend npx tsx prisma/seed-reference.ts
```

Installs the event categories and types (5 categories, 14 types). Idempotent: re-run it after every upgrade. Never run `db:seed` on a real deployment; it loads demo vehicles and telemetry.

## ClickHouse

ClickHouse has no init script: the schema is the numbered files in `deploy/docker/clickhouse/migrations/`, and `ch:migrate` creates it on a fresh server and moves an existing one forward:

```bash
docker compose -f deploy/docker-compose.prod.yml exec backend npx tsx scripts/clickhouse-migrate.ts --status
docker compose -f deploy/docker-compose.prod.yml exec backend npx tsx scripts/clickhouse-migrate.ts
```

`--status` changes nothing; `--dev` bootstraps with the development retention. Each migration file carries the `schema-version` the baseline must match, and `ch:migrate` warns when `CLICKHOUSE_DB` disagrees with the database the SQL names (`routly.*` is written literally; Docker cannot substitute into it).

## Rolling back

Migrations are not reversible. To go back, restore from a backup taken before the upgrade instead of trying to un-apply.

## Telemetry backend switch

Switching `TELEMETRY_BACKEND` between `postgres` and `clickhouse` changes where new points go. It does not migrate points already stored.

## Troubleshooting

A failed `migrate deploy` leaves the database at the last applied migration; fix the cause and re-run, it resumes. Never run `migrate reset` on a deployment: it deletes data and is a development command. If the schema and the database have genuinely diverged, the supported recovery is a restore, not a baseline edit.

## Source files

- `apps/backend/prisma/migrations/`
- `apps/backend/prisma/migrations/README.md`
- `apps/backend/prisma/sql/`
- `apps/backend/scripts/db-baseline.ts`
- `apps/backend/prisma.config.ts`
- `apps/backend/scripts/clickhouse-migrate.ts`
- `apps/backend/scripts/lib/clickhouseMigrate.ts`
- `deploy/docker/clickhouse/migrations/README.md`
- `apps/backend/prisma/seed-reference.ts`
- `docs/deployment.md`
- `.github/workflows/ci.yml`

## Related

- [Upgrades and releases](./upgrades-and-releases.md)
- [Backups and restore](./backups-and-restore.md)
- [Storage](../architecture/storage.md)
