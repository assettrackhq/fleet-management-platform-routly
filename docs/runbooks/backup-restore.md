# Backups: prove they restore

A backup nobody has restored from is a folder of files, not a backup.

## Nightly (systemd)

Installed from `scripts/systemd/routly-backup.{service,timer}` — copy to
`/etc/systemd/system`, edit the paths, `systemctl enable --now
routly-backup.timer`. What to check after installing:

```bash
systemctl list-timers routly-backup
journalctl -u routly-backup -n 50   # the script logs to stderr → journald
ls -la /var/backups/routly/        # fresh archive + .sha256 beside it
```

Without `BACKUP_REMOTE` the archives sit on the same disk as the database —
covers a mistake, not a fire. Without `BACKUP_GPG_RECIPIENT` an archive that
leaves the machine leaves unencrypted. Both ship commented out in
`scripts/systemd/routly-backup.service` — uncomment and set them there.

## Ad-hoc

```bash
./scripts/backup.sh --with-clickhouse   # prints the archive path, nothing else
make restore FILE=backups/routly-backup-<stamp>.tar
```

Deliberately not in the archive: Redis (cache — one cold start to rebuild),
ClickHouse derived tables (the materialised view rebuilds from `telemetry`),
uploads (this deployment has none).

## Restore (destructive)

Restoring drops and recreates every table in the dump — anything written
since the backup is gone.

```bash
# 1. Stop the backend: restoring under a running server lands writes in
#    tables that are about to be dropped.
docker compose -f deploy/docker-compose.prod.yml stop backend

# 2. ClickHouse schema is NOT in the archive (rows only), so create it
#    first. Skip this if ClickHouse is not part of the restore.
docker compose -f deploy/docker-compose.prod.yml run --rm backend npx tsx scripts/clickhouse-migrate.ts

# 3. Restore. The checksum is verified before the database is touched;
#    a damaged archive is a refusal, not a half-restored fleet.
./scripts/restore.sh backups/routly-backup-<stamp>.tar --with-clickhouse

# 4. Start the backend again.
docker compose -f deploy/docker-compose.prod.yml up -d backend
```

The script asks for the database name unless `--yes` is passed (CI drill uses it).

## The drill (quarterly, minimum)

The Infra workflow (run by hand from the Actions tab) restores from a real
archive, which proves the scripts work. It does not prove *your* archives work. Quarterly, on the host:

1. Take a fresh backup, note the archive path.
2. Restore it with `--with-clickhouse` on a scratch database (or accept the
   downtime window and restore in place).
3. Confirm: marker row present, `_prisma_migrations` non-empty, telemetry row
   count matches the manifest inside the archive.

If step 3 fails, the backup pipeline is broken — treat it as an incident,
not as a TODO.
