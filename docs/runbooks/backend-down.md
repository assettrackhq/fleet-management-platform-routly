# Backend down

## Symptoms

- `curl -fsS http://127.0.0.1:3001/health` fails from the host.
- The frontend loads but every API call errors; `$dc ps` shows
  `routly-backend` restarting or `unhealthy`.
- Related alerts: `HighErrorRate`, `CriticalError`, `SlowRequests`.

## Diagnose

```bash
dc="docker compose -f deploy/docker-compose.prod.yml"
$dc ps backend
$dc logs --tail=100 backend
```

Common causes, in order of likelihood:

1. **Missing secret.** With `deploy/docker-compose.prod.yml` an unset
   `BETTER_AUTH_SECRET` stops `docker compose` itself before anything starts
   (`BETTER_AUTH_SECRET must be set`). A backend that exits immediately in
   production is one whose secret is the `.env.example` placeholder, which it
   refuses. Set a random value: `openssl rand -hex 32`.
2. **Database unreachable.** Look for `DatabaseError|ECONNREFUSED|timeout` in
   the log tail — then switch to [`postgres-down.md`](./postgres-down.md),
   the backend is the victim, not the cause.
3. **Bad image / failed start.** `ps` shows `Restarting`: pin down which
   `TAG` is running (`$dc config | grep image:`) and when it last worked.

Liveness vs readiness, for deciding whether a restart is safe:

```bash
curl -fsS http://127.0.0.1:3001/health/live   # process alive
curl -fsS http://127.0.0.1:3001/health/ready  # can serve (db, redis reachable)
```

Live but not ready = do not restart in a loop, fix the dependency instead.

## Fix

```bash
# After fixing deploy/.env or pulling a good image:
$dc up -d backend
$dc exec backend npx prisma migrate deploy   # only if the deploy shipped migrations
```

## Verify

```bash
curl -fsS http://127.0.0.1:3001/health
curl -fsS http://127.0.0.1:3000/health
$dc ps   # backend (healthy), frontend up
```

If it does not come back in 2 minutes, stop restarting and read the logs —
a crash loop is a config or data problem, not a timing problem.
