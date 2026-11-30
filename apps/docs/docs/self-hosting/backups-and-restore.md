---
title: "Backups and restore"
description: "Take, schedule, encrypt, ship offsite and restore backups."
sidebar_position: 9
---

# Backups and restore

Two scripts that are a pair: `scripts/backup.sh` and `scripts/restore.sh`. The Infrastructure workflow (`.github/workflows/infra.yml`) runs a real restore from a real archive, so the two cannot drift apart unnoticed. It is started by hand: run it before a release and after touching either script.

## What a backup contains

One `.tar` archive holding the Postgres dump (`pg_dump` custom format, `--no-owner --no-privileges`), optionally the raw ClickHouse telemetry (`telemetry.native.gz`), and a `manifest.json` naming each file with its hash. A `.sha256` sits beside the archive; the restore refuses an archive that does not match it.

Left out on purpose: Redis (a cache and rate-limit counters; losing it costs one cold start), ClickHouse's derived tables (`latest_positions` refills from telemetry inserts), and the ClickHouse schema (comes from `ch:migrate`, not the dump).

## Taking one

```bash
./scripts/backup.sh                      # Postgres only
./scripts/backup.sh --with-clickhouse    # and the raw telemetry
make -C deploy backup CLICKHOUSE=1                 # the same thing
```

The path is printed on stdout and nothing else is. You need `pg_dump` on the host or a running `postgres` container; the script detects whichever it has.

## Options

| Variable | Default | Purpose |
|---|---|---|
| `BACKUP_DIR` | `./backups` | Where archives are written |
| `BACKUP_RETENTION_DAYS` | `14` | Prune older archives; `0` keeps everything |
| `BACKUP_PG_MODE` | Detected | `local` or `docker`, when the machine has both |
| `BACKUP_GPG_RECIPIENT` | Off | Encrypt the archive to a public key in the user's keyring |
| `BACKUP_REMOTE` | Off | Copy offsite with `rclone`, or the `aws` CLI for `s3://` |
| `BACKUP_CLICKHOUSE` | `false` | Same as `--with-clickhouse` |

## Nightly schedule

`scripts/systemd/` holds a unit and a timer (03:17 daily, persistent across downtime). Edit the paths to where the repository sits, then:

```bash
sudo cp scripts/systemd/routly-backup.* /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now routly-backup.timer

systemctl list-timers routly-backup      # when it next runs
journalctl -u routly-backup -n 50        # how the last one went
```

The unit runs `backup.sh --with-clickhouse` with `BACKUP_DIR=/var/backups/routly` and reads the deployment's own `.env`.

## Restoring

Destructive: every table in the dump is dropped and recreated. Stop the backend first, and on a fresh machine run `ch:migrate` before loading rows into ClickHouse.

```bash
docker compose -f deploy/docker-compose.prod.yml stop backend
./scripts/restore.sh backups/routly-backup-20260922T031700Z.tar --with-clickhouse
docker compose -f deploy/docker-compose.prod.yml start backend
```

Without `--yes` the script asks you to type the database name. `--with-clickhouse` appends rather than replaces: telemetry is an immutable log and the materialised view refills from the inserts.

## Proving it

Restore one archive onto a scratch database and watch the fleet come back. A backup never restored from is a folder of files. The drill schedule lives in the backup runbook: [backup-restore](https://github.com/assettrackhq/fleet-management-platform-routly/blob/main/docs/runbooks/backup-restore.md).

## Scaling the approach

`pg_dump` reads the whole database in one transaction and the telemetry dump streams one table through one response. Fine into the tens of gigabytes; beyond that use `pgBackRest` or WAL archiving for Postgres and `clickhouse-backup` for telemetry, both incremental with point-in-time recovery, which these scripts do not do.

## Source files

- `scripts/backup.sh`
- `scripts/restore.sh`
- `scripts/lib/backup-common.sh`
- `scripts/systemd/routly-backup.service`
- `scripts/systemd/routly-backup.timer`
- `deploy/Makefile`
- `docs/deployment.md`

## Related

- [Runbooks](./runbooks.md)
- [Database migrations](./database-migrations.md)
