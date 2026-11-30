# Ship a release / roll back

## Ship an upgrade

```bash
cd /opt/routly
git pull
TAG=X.Y.Z GHCR_REPO=assettrackhq/fleet-management-platform-routly \
  docker compose -f deploy/docker-compose.prod.yml pull
TAG=X.Y.Z GHCR_REPO=assettrackhq/fleet-management-platform-routly \
  docker compose -f deploy/docker-compose.prod.yml up -d
```

Building on the server instead of pulling images: the same `build` and `up -d backend
frontend` with `-f deploy/docker-compose.yml`.

Then, in this order:

1. **Migrations after the new backend is up, not before.** The container
   carries the migration files; running them from the old image applies the
   old set.
   ```bash
   docker compose -f deploy/docker-compose.prod.yml exec backend npx prisma migrate deploy
   docker compose -f deploy/docker-compose.prod.yml exec backend npx tsx prisma/seed-reference.ts  # idempotent
   ```
2. **Check the changelog** for anything a running install must act on
   (unskippable migration, renamed variable, changed response) — below 1.0 a
   minor may change an interface, and the tag is the only warning. Read it
   *before* `up -d`: some steps run from the new image ahead of the new backend
   — the upgrade that ships service-plan origins needs
   `ops:backfill-maintenance-origin --all-orgs --apply` via `run --rm` before the
   reminder scheduler's first tick, a minute after boot, or every overdue plan is
   emailed at once.
3. **Admin console** ships separately (`deploy/README.md`): CI deploys it on
   pushes touching `apps/admin/`, `packages/ui`, `packages/tokens` or the lockfile;
   otherwise `./deploy/ship-admin.sh`.

## Verify

```bash
curl -fsS http://127.0.0.1:3001/health && curl -fsS http://127.0.0.1:3000/health
docker compose -f deploy/docker-compose.prod.yml exec backend npx prisma migrate status
curl -s https://admin.example.com/build-sha.txt   # matches the tag's short SHA
```

## Roll back

- **App images:** set `TAG` to the previous release and `up -d` again.
  Migrations are forward-only — a rollback does not un-apply them, so check
  whether the rolled-back code runs against the newer schema before declaring
  victory. When in doubt, restore the database to a pre-upgrade backup
  ([`backup-restore.md`](./backup-restore.md)) instead of running old code on
  a new schema.
- **Admin console:** `./deploy/ship-admin.sh --rollback` puts the previous
  bundle back (no image tags there — the copy is the rollback).
