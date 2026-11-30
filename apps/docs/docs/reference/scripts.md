---
title: "Scripts"
description: "Every operator, CI and maintenance script with its command, purpose and safety defaults."
sidebar_position: 2
---

# Scripts

Run backend scripts from `apps/backend/` with `pnpm <name>` (for example `pnpm ops:create-admin`) or directly with `npx tsx scripts/<name>.ts`. Every script documents itself in its header comment; `npx tsx scripts/<name>.ts --help` prints it where supported.

## Backend scripts

| Command | File | When to use | Safe by default |
|---|---|---|---|
| `pnpm ch:migrate` | `apps/backend/scripts/clickhouse-migrate.ts` | Apply the ClickHouse schema. Run beside `prisma migrate deploy` on every deploy. | Yes (idempotent; `--status` inspects without writing) |
| `pnpm openapi` | `apps/backend/scripts/openapi.ts` | Regenerate root `packages/sdk/openapi.json` from the route schemas. No database needed. | Yes (writes a file, touches no data) |
| `pnpm ops:create-admin` | `apps/backend/scripts/create-admin.ts` | Create the first admin on a fresh install (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_ORG_SLUG`). | No (writes a user and possibly an organisation) |
| `pnpm ops:reset-password` | `apps/backend/scripts/reset-password.ts` | Set a user's password from the server. | No (writes) |
| `pnpm ops:sync-flespi` | `apps/backend/scripts/sync-flespi-vehicles.ts` | Pull the device inventory from Flespi into vehicles (`FLESPI_IDENTS`, `SYNC_ORG_SLUG`). | No (writes) |
| `pnpm ops:cleanup-vehicles` | `apps/backend/scripts/cleanup-vehicles.ts` | Delete empty vehicle rows. | Yes (dry run; `--apply` writes) |
| `pnpm ops:update-idents` | `apps/backend/scripts/update-vehicle-idents.ts` | Re-point vehicle idents at new device ids. | Yes (dry run; `--apply` writes) |
| `pnpm ops:check-vehicles` | `apps/backend/scripts/check-vehicles.ts` | Inspect vehicles for data problems. | Yes (read-only) |
| `pnpm ops:backfill-maintenance-origin` | `apps/backend/scripts/maintenance-backfill-origin.ts` | Once, at the upgrade that ships service-plan origins, before the new backend starts: origins for old plans, already-due plans marked as told so the first reminder tick is not a burst. `--all-orgs` for the deploy step. | Yes (dry run; `--apply` writes) |
| `pnpm ops:register-devices` | `apps/backend/scripts/register-devices.ts` | Create vehicles for unclaimed devices. | Yes (dry run; `--apply` writes) |
| `pnpm ops:replay-telemetry` | `apps/backend/scripts/replay-telemetry.ts` | Re-ingest a telemetry slice from a `.jsonl` file when debugging ingest. | No (re-ingests data) |
| `bash apps/backend/scripts/reset-database.sh` | `apps/backend/scripts/reset-database.sh` | Wipe both databases and rebuild from schemas. Pre-data only. | No (requires `CONFIRM=yes`) |

## Shared conventions

- `--org=<slug|id>` names the tenant. It is mandatory whenever more than one organisation exists.
- Dry run is the default where a script can write; `--apply` turns the inspection into a write.
- `--help` prints the script's header comment.
- Shared plumbing lives in `apps/backend/scripts/lib/` (`scriptCli`, `queries`, `clickhouseMigrate`, `clickhouseSchema`), not inline in each script.

## Root scripts

| Script | When |
|---|---|
| `scripts/backup.sh [--with-clickhouse] [--out DIR]` | Nightly systemd timer and ad-hoc snapshots. Prints the archive path on stdout. Keeps 14 archives by default (`BACKUP_RETENTION_DAYS`). |
| `scripts/restore.sh ARCHIVE [--yes] [--with-clickhouse]` | Disaster recovery and the CI drill. Verifies the checksum first and asks before dropping unless `--yes`. Stop the backend first. |
| `scripts/lib/backup-common.sh` | Shared plumbing for backup and restore. Sourced, never executed directly. |
| `scripts/check-toolchain.sh` (`pnpm check:toolchain`) | Checks one Node and one pnpm version across `.nvmrc`, `packageManager` and both Node Dockerfiles. CI runs it before anything slow. |
| `scripts/check-licenses.mjs` (`pnpm check:licenses`) | Fails on a dependency licence this project cannot ship. |
| `scripts/check-boundaries.mjs` | Part of `pnpm boundaries`: module boundary checks. |
| `scripts/check-endpoints.mjs` | Part of `pnpm boundaries`: every hand-written `/v1/...` path in mobile, admin and the mocks exists in `packages/sdk/openapi.json`. |
| `scripts/sync-versions.mjs` (`pnpm version:set x.y.z`) | Sets one version across all fourteen `package.json` files. Run before tagging, then `pnpm install --lockfile-only`. |
| `scripts/record-demo.mjs` (`pnpm record:demo`) | Re-records `docs/assets/demo.webp` from the demo build. Needs ffmpeg, webp and Playwright Chromium. `DEMO_ORIGIN` records the deployed demo; `KEEP_FRAMES=1` keeps the frames. |
| `scripts/systemd/routly-backup.{service,timer}` | Nightly backup install: copy to `/etc/systemd/system`, edit paths, `enable --now`. |

## Deploy scripts

`deploy/ship-admin.sh` ships the admin console to a host over SSH when the normal workflow cannot run. It ships `origin/main`, never the working tree, and keeps the previous bundle beside the new one as the rollback. `ROUTLY_HOST` names the target host and has no default; `ROUTLY_USER`, `ROUTLY_SSH`, `ROUTLY_ADMIN_ROOT` and `ROUTLY_ADMIN_URL` are optional (see `deploy/README.md`).

## Make targets

| Target | What it does |
|---|---|
| `make -C deploy build` / `up` / `down` / `restart` | Build, start, stop and restart the full stack. |
| `make -C deploy logs` / `logs-backend` / `logs-frontend` | Follow container logs. |
| `make -C deploy ps` | Show running containers. |
| `make -C deploy dev` / `dev-down` / `dev-logs` | Start, stop and follow the development databases (`deploy/docker-compose.dev.yml`). |
| `make -C deploy install` | `pnpm install`. |
| `make -C deploy db-reset` | Delete all database volumes. |
| `make -C deploy db-shell` / `db-clickhouse` / `db-redis` | Open a Postgres shell, the ClickHouse client and the Redis CLI. |
| `make -C deploy backup` / `restore FILE=...` | Snapshot and restore. Append `CLICKHOUSE=1` to include telemetry. |
| `make -C deploy clean` / `prune` | Remove containers, images and volumes; prune Docker disk usage. |
| `make -C deploy health` | Probe the backend through nginx (`/api/health`) and the frontend (`/health`). |
| `make -C deploy prod-build` / `prod-up` / `prod-pull` | Build without cache, start with rebuild, pull latest images. |

## Seeds

| Command | What it writes |
|---|---|
| `pnpm db:seed` | Wipes operator data and inserts the demo fleet (organisations, users, groups, drivers, vehicles, events, trips, report templates). Refuses against production unless `ALLOW_DESTRUCTIVE_SEED=1`. |
| `pnpm db:seed-events` | Inserts only the reference event types. Deletes nothing. |
| `pnpm db:seed:reference` | Installs the reference vocabulary (categories and types, upserted by slug). Safe to run twice and against production; touches no operator data. |
| `pnpm db:perf-seed` | Seeds 500 vehicles over 90 days (trips, intervals, events, alerts, notifications, audit entries, Postgres telemetry for every tenth vehicle) for reading query plans. Deterministic. A re-run first removes its own `perf-` rows and touches nothing else. Refuses when `NODE_ENV=production`; point `DATABASE_URL` at a scratch database. About two minutes. |
| `pnpm db:explain [--plans <query>]` | Prints `EXPLAIN (ANALYZE, BUFFERS)` for the hot queries in `apps/backend/scripts/lib/hotQueries.ts` against the perf seed: slowest statement, rows, costliest scan, buffer hits and reads. Read-only. |

## Source files

- `apps/backend/scripts/README.md`
- `scripts/README.md`
- `apps/backend/package.json`
- `package.json`
- `deploy/Makefile`
- `apps/backend/scripts/lib/scriptCli.ts`
- `deploy/ship-admin.sh`

## Related

- [Commands](../development/commands.md)
- [Environment variables](./environment-variables.md)
- [Backups and restore](../self-hosting/backups-and-restore.md)
