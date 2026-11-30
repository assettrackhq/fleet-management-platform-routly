---
title: "Upgrades and releases"
description: "Move to a new version, verify image provenance and roll back."
sidebar_position: 10
---

# Upgrades and releases

## Versioning

One version across the workspace: every package carries the same number because they release together. Versions follow semantic versioning, and the format follows Keep a Changelog. Before 1.0 a minor may change an interface; a migration you cannot skip, a renamed variable or a changed API response is called out under **Changed** with what to do about it. Read those entries before anything else.

## Upgrading

```bash
cd /opt/routly
export TAG=<version>   # no leading v; or latest

docker compose -f deploy/docker-compose.prod.yml pull
docker compose -f deploy/docker-compose.prod.yml up -d

docker compose -f deploy/docker-compose.prod.yml exec backend npx tsx scripts/clickhouse-migrate.ts
docker compose -f deploy/docker-compose.prod.yml exec backend npx tsx prisma/seed-reference.ts

curl -fsS http://127.0.0.1:3001/health/ready
```

Back up first. All three data steps are idempotent and belong in whatever runs your deploy. Building on the server instead of pulling images: `docker compose build backend frontend && docker compose up -d backend frontend`, then the same migration and health-check steps. This repository ships CI but no deploy workflow; these commands are the whole contract.

Some releases add a one-off data step that has to run from the new image *before* it starts, called out in the changelog under **Changed**. The release that introduces service-plan origins is one: run `docker compose -f deploy/docker-compose.prod.yml run --rm backend npx tsx scripts/maintenance-backfill-origin.ts --all-orgs --apply` between `pull` and `up -d`, or the reminder scheduler's first tick — a minute after boot — emails every user about every plan the new semantics put past due.

## Verifying images

Every tag publishes `ghcr.io/assettrackhq/fleet-management-platform-routly-backend`, `-frontend` and `-nginx` for `linux/amd64` and `linux/arm64`, each with an SBOM and a build-provenance attestation:

```bash
docker buildx imagetools inspect \
  ghcr.io/assettrackhq/fleet-management-platform-routly-backend:v0.1.0

gh attestation verify \
  oci://ghcr.io/assettrackhq/fleet-management-platform-routly-backend:v0.1.0 \
  --repo assettrackhq/fleet-management-platform-routly
```

## Rolling back

Set `TAG` back, pull, restart. If a migration already ran, restore from the pre-upgrade backup: migrations do not un-apply. The full ship-and-roll-back sequence is the release runbook: [release](https://github.com/assettrackhq/fleet-management-platform-routly/blob/main/docs/runbooks/release.md).

## Building your own

Point `GHCR_REPO` at a registry you control and push there; `.github/workflows/release.yml` is the workflow that does it here (tags `v*.*.*`, provenance `mode=max`, SBOM on). There is deliberately no default: which registry you run from is a choice you make.

## Source files

- `CHANGELOG.md`
- `docs/deployment.md`
- `deploy/docker-compose.prod.yml`
- `.github/workflows/release.yml`
- `.github/CONTRIBUTING.md`

## Related

- [Backups and restore](./backups-and-restore.md)
- [Database migrations](./database-migrations.md)
- [Releasing](../development/releasing.md)
