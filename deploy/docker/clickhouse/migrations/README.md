# ClickHouse migrations

Postgres has `prisma migrate`; this is the same idea for the other store, and
it is the only way the schema is created. There is no init script: a fresh
ClickHouse is an empty server, and `ch:migrate` builds `routly` on it from
`0001_baseline.sql` onwards.

```sh
pnpm --filter @routly/backend ch:migrate            # apply what is pending
pnpm --filter @routly/backend ch:migrate --status   # report, change nothing
pnpm --filter @routly/backend ch:migrate --dev      # keep raw points a week
```

Run it wherever `prisma migrate deploy` runs. It is idempotent: a version
already in `routly.schema_migrations` is skipped.

## Writing one

- A change is one new file here, `NNNN_short_name.sql`. Nothing else holds the
  schema, so there is no second copy to keep in step.
- `{{TTL_DAYS}}` is the raw-point retention: 90 days, or 7 with `--dev`. Use it
  in any `TTL` clause; it is the only parameter.
- Statements are split on `;`, so don't put a semicolon inside a string literal.
- Prefer `IF NOT EXISTS` / `IF EXISTS`: a version is recorded only after every
  statement in the file succeeded, so a file that half-applied is rerun from the
  top.
- `ALTER TABLE ... ON CLUSTER` is not used here; this schema is single-node.
- A migration that rewrites data is a migration like any other, but say in a
  comment how long it takes on a fleet-sized table.
- The baseline was written when Routly had no production users, so it replaced
  the earlier init scripts and their migrations outright. From here a change to
  an existing table is an `ALTER`, never an edit of an applied file.
