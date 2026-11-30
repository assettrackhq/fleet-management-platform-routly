# Runbooks

Symptom → diagnose → fix → verify. Each runbook fits one incident; start from
the symptom, not from the service.

| Symptom | Runbook |
|---|---|
| API unhealthy, frontend shows errors | [`backend-down.md`](./backend-down.md) |
| `PostgresDown` / `DatabaseErrors` firing | [`postgres-down.md`](./postgres-down.md) |
| `TelemetryIngestSilent` / `TelemetryStoredZero` firing | [`ingest-silent.md`](./ingest-silent.md) |
| Shipping an upgrade or rolling one back | [`release.md`](./release.md) |
| Proving backups restore (or actually restoring) | [`backup-restore.md`](./backup-restore.md) |

Setting up a host from scratch is not an incident — that is
[`docs/deployment.md`](../deployment.md). These start where it ends.

Conventions used in all of them:

- `dc` = `docker compose -f deploy/docker-compose.prod.yml`. All commands run from the
  repo root on the deployment host (`/opt/routly`).
- App containers publish on `127.0.0.1` only — probe `127.0.0.1:3001` and
  `127.0.0.1:3000`, never `localhost:80`, when checking from the host.
- Every fix ends with a verify step. A fix without a verify is a guess.
- Alerts referenced by name exist in `deploy/docker/loki/rules/fake/routly-alerts.yml`
  (ingest, errors) and `deploy/docker/prometheus/rules/postgres.yml` (database).
  If an alert below does not match those files, the runbook is stale — fix it.

Adding a runbook: copy the shortest one, keep the four sections
(Symptoms / Diagnose / Fix / Verify), name it after the symptom.
A runbook written after the incident is still a runbook.
