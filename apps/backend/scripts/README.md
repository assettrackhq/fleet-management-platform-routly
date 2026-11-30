# apps/backend/scripts/

Operator scripts that run against a deployment's databases. Every script
documents itself in its header comment — `npx tsx scripts/<name>.ts --help`
prints it where supported. This index says when to reach for which one.

Run them with the package script (`pnpm --filter @routly/backend <name>`)
or directly with `npx tsx` from `apps/backend/`.

| Script | When |
|---|---|
| `clickhouse-migrate.ts` (`ch:migrate`) | Apply the ClickHouse schema. Idempotent — runs on every deploy beside `prisma migrate deploy`. `--status` to inspect, `--dev` for dev retention. |
| `openapi.ts` (`openapi`) | Regenerate `packages/sdk/openapi.json` from the route schemas. No database needed. |
| `create-admin.ts` (`ops:create-admin`) | First admin on a fresh install (env: `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_ORG_SLUG`). |
| `reset-password.ts` (`ops:reset-password`) | Set a user's password from the server. |
| `sync-flespi-vehicles.ts` (`ops:sync-flespi`) | Pull the device inventory from Flespi into vehicles. |
| `cleanup-vehicles.ts` (`ops:cleanup-vehicles`) | Delete empty vehicle rows. Dry run by default. |
| `update-vehicle-idents.ts` (`ops:update-idents`) | Re-point vehicle idents at new device ids. Dry run by default. |
| `check-vehicles.ts` (`ops:check-vehicles`) | Inspect vehicles for data problems. Read-only. |
| `register-devices.ts` (`ops:register-devices`) | Create vehicles for unclaimed devices. Dry run by default. |
| `maintenance-backfill-origin.ts` (`ops:backfill-maintenance-origin`) | Once, at the upgrade that ships service-plan origins (D2), **before the new backend's first reminder tick**: snapshots current readings into plans that predate the origin and marks plans already due as told, so the upgrade does not email every user about every plan at once. The dry run counts standing changes against the old semantics, calendar flips included. `--all-orgs` for the deploy step. Dry run by default. |
| `replay-telemetry.ts` (`ops:replay-telemetry`) | Re-ingest a telemetry slice from a `.jsonl` file (debugging ingest). |
| `db-baseline.ts` | Regenerate the single Postgres migration from `schema.prisma` and `prisma/sql/*.sql` (`pnpm db:baseline`). |
| `db-reset.ts` | Drop the local dev database, apply the baseline, load reference data (`pnpm db:reset`). |
| `reset-database.sh` | Wipe both databases and rebuild from schemas. `CONFIRM=yes` required. Pre-data only. |

Conventions (enforced by `lib/scriptCli.ts`, tested in `src/__tests__/`):

- `--org=<slug|id>` names the tenant — mandatory whenever more than one exists.
- Dry run is the default; `--apply` turns an inspection into a write.
- Shared plumbing lives in `lib/` (`scriptCli`, `queries`, `clickhouseMigrate`, `clickhouseSchema`) with unit tests beside the code that uses it — not inline in each script.

Not here: `prisma/seed*.ts` (seed data, run via `db:seed*`), `scripts/` at the repo
root (host-level ops: backup, licences, toolchain — see `scripts/README.md`).
