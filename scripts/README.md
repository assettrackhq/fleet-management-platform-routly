# scripts/

Operator and CI scripts. Every file documents itself in its header comment
(`backup.sh` and `restore.sh` also print theirs with `--help`). This index says
when to reach for which one.

| Script | When |
|---|---|
| `backup.sh [--with-clickhouse] [--out DIR]` | Nightly systemd timer and ad-hoc snapshots. Prints the archive path on stdout. |
| `restore.sh ARCHIVE [--yes] [--with-clickhouse]` | Disaster recovery and the CI drill. Verifies checksum first, asks before dropping unless `--yes`. Stop the backend first. |
| `lib/backup-common.sh` | Shared plumbing for the two above (sourced, never executed). |
| `check-toolchain.sh` (`pnpm check:toolchain`) | One Node + one pnpm across `.nvmrc`, `packageManager` and both Node Dockerfiles. CI runs it before anything slow. |
| `check-licenses.mjs` (`pnpm check:licenses`) | Fails on a dependency licence this project cannot ship. `--self-test` first, as CI does. |
| `check-endpoints.mjs` (part of `pnpm boundaries`) | Every hand-written `/v1/...` path in mobile, admin and the mocks' handlers exists in `openapi.json`. A typo 404s at runtime, so this is the gate. |
| `check-doc-paths.mjs` (part of `pnpm boundaries`) | Every backticked repo path in the docs and READMEs (`apps/...`, `packages/...`, `deploy/...`) exists, tracked or generated. A renamed file otherwise leaves a docs page pointing at nothing. |
| `check-image-scripts.mjs` (part of `pnpm boundaries`) | Every script the docs run with `backend npx tsx …` imports only what the backend image ships (`scripts/`, `prisma/`, no `src/`). Otherwise the documented command dies on a missing module inside the container. |
| `sync-versions.mjs` (`pnpm version:set x.y.z`) | One version across all fourteen `package.json` files. Run before tagging; then `pnpm install --lockfile-only`. |
| `record-demo.mjs` (`pnpm record:demo`) | Re-records `docs/assets/demo.webp` from the demo build. Needs ffmpeg, webp and Playwright Chromium. |
| `record-demo/` | The tour itself: `tour.mjs` (the lap), `pointer.mjs`, `encode.mjs`. |
| `systemd/routly-backup.{service,timer}` | Nightly backup install — copy to `/etc/systemd/system`, edit paths, `enable --now`. |

Related, kept elsewhere for a reason:

- `deploy/ship-admin.sh` — ships the admin console to the host in `ROUTLY_HOST` (see `deploy/README.md`). Lives next to the vhost config it deploys beside, not here.
- `apps/backend/scripts/` — app-adjacent ops: `create-admin.ts`, `openapi.ts`, `clickhouse-migrate.ts`, device sync. They run through `tsx` against the backend tree.
- `packages/config/biome/` — GritQL lint rules (design system), not ops.

Runbooks for incidents live in [`docs/runbooks/`](../docs/runbooks/). If a 3am
fix is not there, the fix belongs there too — a runbook written after the
incident is still a runbook.
