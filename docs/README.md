# Docs

Where deployment and operations knowledge lives. One question, one place —
if an answer exists in two, the older copy is a bug, not a backup.

| Question | Answer |
|---|---|
| How do I install and run this in production? | [`docs/deployment.md`](./deployment.md) — the operator guide: deploy, env, maintenance reference |
| Something is down at 3am, what do I do? | [`runbooks/`](./runbooks/) — symptom-first incident steps |
| How do I ship the admin console? | [`deploy/README.md`](../deploy/README.md) — next to `ship-admin.sh`, which is what it documents |
| How do backups work? | [`docs/deployment.md`](./deployment.md) for the reference, [`runbooks/backup-restore.md`](./runbooks/backup-restore.md) for the drill |
| What do the scripts do? | [`scripts/README.md`](../scripts/README.md) — index of every operator script |
| What does each setting do? | `.env.example` files (`deploy/` + per app) — inline docs at the variable |
| Why is this config the way it is? | Header comments inside `docker/*/` and `docker-compose.*.yml` — kept with the config they explain |
| How do I contribute code? | [Contributing guide](../apps/docs/docs/development/contributing.md) (setup, coding rules), [`CONTRIBUTING.md`](../.github/CONTRIBUTING.md) (DCO) |

Rules for adding docs:

- Incidents go in `runbooks/`, setup and reference in `deployment.md`, rationale in the config's own header comment.
- A runbook links the reference it acts on; the reference links the runbook that drills it. One direction only is a dead end.
- `deploy/` holds things that ship (scripts, vhost copies); prose about them lives in `deploy/README.md`, not scattered.
