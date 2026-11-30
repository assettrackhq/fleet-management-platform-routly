# Postgres baseline

`00000000000000_baseline` is the only migration until the first release. It is
generated, not written: edit `prisma/schema.prisma` or a file in `prisma/sql/`,
then run, from the repository root:

```sh
pnpm --filter @routly/backend db:baseline
```

That writes `migration.sql` as, in order:

1. `prisma/sql/*.pre.sql`: the extensions (`pg_trgm`, `btree_gist`), which the
   generated trigram indexes need first;
2. `prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script`;
3. every other `prisma/sql/*.sql`, in name order.

It also deletes any other folder in this directory. No database is needed. A unit
test (`src/__tests__/baselineDrift.test.ts`) fails when the committed file differs
from what the command would write, so a schema change without a regenerated
baseline cannot pass `pnpm test`.

Rebuild a development database with `pnpm --filter @routly/backend db:reset`: it drops
the database in `DATABASE_URL`, applies the baseline and loads the reference data.
Apply to a deployment with `prisma migrate deploy`, never `db push`. The baseline
is not an upgrade path for a database built from an earlier version of it; reset
dev, test and demo databases and reseed them.

## What `prisma/sql/` holds

SQL Prisma cannot express, each part documented on its model in `schema.prisma`:

- `010_indexes.sql`: partial unique indexes (`analysis_profile_kind_system_key`,
  `driver_assignment_one_open_per_vehicle`, `sensor_mapping_system_tracker_type_key`)
  and partial lookup indexes (`activity_open_idx`, `vehicle_live_idx`,
  `driver_live_idx`, `user_live_idx`).
- `020_checks.sql`: analysis scope targets, custom-field key syntax, positive vehicle
  dimensions, valid event/activity/assignment time bounds.
- `030_foreign_keys.sql`: composite foreign keys with column-specific `ON DELETE SET NULL`
  for an activity's driver and an event's parent. Prisma records SetNull; the SQL
  clears only the nullable reference and keeps the required tenant.

BRIN telemetry, JSONB custom-field and trigram search indexes are in the schema
itself. No data backfills or temporary migration functions belong in an
empty-database baseline.

Prisma's implicit many-to-many join tables keep its reserved A/B columns.
Explicit tenant-scoped joins are a later domain change.

## At the first release

The baseline is frozen. From then on a schema change is a new numbered migration
(`prisma migrate dev`), `db:baseline` and the drift test are removed, and
`prisma/sql/` content goes into the migration that needs it.
