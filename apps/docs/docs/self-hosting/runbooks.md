---
title: "Runbooks"
description: "Symptom-first incident procedures, kept in the repository and linked from here."
sidebar_position: 15
---

# Runbooks

The procedures live in `docs/runbooks/` in the repository, outside this site, so every link on this page goes to GitHub. Do not copy them elsewhere; a procedure in two places is a procedure that is wrong in one.

## How to use them

Each runbook has four sections: Symptoms, Diagnose, Fix, Verify. A fix without a verify step is a guess. Commands use `dc` for `docker compose -f deploy/docker-compose.prod.yml` and run from the repository root on the host (`/opt/routly`). App containers publish on `127.0.0.1` only, so probe `127.0.0.1:3001` and `127.0.0.1:3000` from the host, never `localhost:80`.

## Symptom index

| Symptom | Runbook |
|---|---|
| API unhealthy, frontend shows errors | [Backend down](https://github.com/assettrackhq/fleet-management-platform-routly/blob/main/docs/runbooks/backend-down.md) |
| `PostgresDown` or `DatabaseErrors` firing | [Postgres down](https://github.com/assettrackhq/fleet-management-platform-routly/blob/main/docs/runbooks/postgres-down.md) |
| `TelemetryIngestSilent` or `TelemetryStoredZero` firing | [Telemetry ingest silent](https://github.com/assettrackhq/fleet-management-platform-routly/blob/main/docs/runbooks/ingest-silent.md) |
| Shipping an upgrade or rolling one back | [Ship a release or roll back](https://github.com/assettrackhq/fleet-management-platform-routly/blob/main/docs/runbooks/release.md) |
| Proving backups restore, or actually restoring | [Backups: prove they restore](https://github.com/assettrackhq/fleet-management-platform-routly/blob/main/docs/runbooks/backup-restore.md) |

Start at the index: [Runbooks index](https://github.com/assettrackhq/fleet-management-platform-routly/blob/main/docs/runbooks/README.md). Setting up a host from scratch is not an incident; that is `docs/deployment.md`.

## Alert names

Each alert named above exists in `deploy/docker/loki/rules/fake/routly-alerts.yml` (ingest, errors) or `deploy/docker/prometheus/rules/postgres.yml` (database). If an alert name on this page does not match those files, the runbook is stale: fix it.

The ingest runbooks pair with [Monitoring and health](./monitoring.md), which documents what each alert measures. The release and backup runbooks pair with [Upgrades and releases](./upgrades-and-releases.md) and [Backups and restore](./backups-and-restore.md): the runbook is the incident path, the guide page is the planned path, and both end at the same commands.

## Writing a runbook

Copy the shortest runbook, keep the four sections, name it after the symptom. A runbook written after the incident is still a runbook.

## Source files

- `docs/runbooks/README.md`
- `docs/runbooks/backend-down.md`
- `docs/runbooks/postgres-down.md`
- `docs/runbooks/ingest-silent.md`
- `docs/runbooks/release.md`
- `docs/runbooks/backup-restore.md`
- `docs/README.md`

## Related

- [Monitoring and health](./monitoring.md)
- [Backups and restore](./backups-and-restore.md)
- [Upgrades and releases](./upgrades-and-releases.md)
