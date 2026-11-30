# Deploying the admin console

> Part of the docs map in [`docs/README.md`](../docs/README.md). The product
> itself deploys via [`docs/deployment.md`](../docs/deployment.md); this page is only
> the static console beside it.

`admin.routly.app` is the admin console: a static bundle served by nginx on the
deploy host, with `/api` proxied to the backend on the same host so the Better
Auth session cookie is first-party. The host is the one the product runs on —
`routly-frontend`, `routly-backend`, Postgres, Redis and ClickHouse are all
containers beside it. Which host it is, who logs in and how the connection is
made are settings (below), not part of the scripts.

Two ways to ship, and they do the same thing:

| | What | When |
|---|---|---|
| `.github/workflows/deploy-admin.yml` | On a push to `main` that touches `apps/admin/`, `packages/ui`, `packages/tokens` or the lockfile | Normally |
| `./deploy/ship-admin.sh` | Builds `origin/main` here, copies the bundle over SSH | No CI credentials, Actions stopped, or a rollback that should not wait for a build |

Both keep the previous bundle as `/var/www/admin.routly.app.bak-<timestamp>` and
keep the three most recent. There is no image tag to go back to, so the copy is
the rollback:

```bash
./deploy/ship-admin.sh --rollback
```

## Where it ships

Repository **variables** for the workflow (**Settings → Secrets and variables →
Actions → Variables**), environment variables for the script. Nothing is
defaulted to a particular machine.

| Setting (workflow variable / script environment) | Meaning | Default |
|---|---|---|
| `ROUTLY_HOST` | Host that serves the console. **Required.** | none |
| `ROUTLY_USER` | Login on that host. | `root` |
| `ROUTLY_SSH` | Script only: the command that opens a session, split on spaces. Use `tailscale ssh` for a host reachable over a tailnet. | `ssh` |
| `ROUTLY_ADMIN_ROOT` | Directory nginx serves. | `/var/www/admin.routly.app` |
| `ROUTLY_ADMIN_URL` | Public address, for the checks after the copy. | `https://admin.routly.app` |
| `ROUTLY_TAILSCALE` | Workflow only: `true` makes the runner join a tailnet first. | unset |

```bash
ROUTLY_HOST=deploy.example.com ./deploy/ship-admin.sh
ROUTLY_HOST=deploy.example.com ./deploy/ship-admin.sh --rollback
```

The script builds in a fresh `mktemp` directory and removes it on exit.

## What the workflow needs

`ROUTLY_HOST` and one repository secret:

- `ADMIN_DEPLOY_SSH_KEY` — the private half of an ed25519 key whose public half
  is in the deploy user's `~/.ssh/authorized_keys` on the host. Generate it with
  `ssh-keygen -t ed25519 -C routly-admin-deploy -f "$(mktemp -d)/routly-admin-deploy"`
  and delete the local copies once both halves are in place.

With none of them set the workflow runs, says so in a notice and publishes
nothing — a red check on every push for a state nobody has configured teaches
people to ignore red checks — and `ship-admin.sh` is the way to deploy. With
some but not all of them set it fails, because that is a real mistake.

### Hosts reachable over a tailnet only

Set `ROUTLY_TAILSCALE` to `true` and add two more secrets, `TS_OAUTH_CLIENT_ID`
and `TS_OAUTH_SECRET`: a Tailscale OAuth client (**Settings → OAuth clients** in
the admin console) with the `auth_keys` write scope and the `tag:ci` tag. The
runner joins the tailnet as an ephemeral node for the length of the job; nothing
persists between runs. The tailnet ACL has to grant `tag:ci` SSH to the host as
the deploy user. In the policy file:

```hujson
"ssh": [
  { "action": "accept", "src": ["tag:ci"], "dst": ["tag:tagged-devices"], "users": ["root"] },
],
```

## One-time server setup

`nginx/admin.example.com.conf` in this directory is the vhost, with
`admin.example.com` standing in for the console's hostname: replace it
throughout the copy with your own before enabling it. On a host that does not
have the vhost yet:

```bash
sudo cp deploy/nginx/admin.example.com.conf /etc/nginx/sites-available/admin-routly
sudo sed -i 's/admin\.example\.com/admin.your-domain.com/g' /etc/nginx/sites-available/admin-routly
sudo ln -sf /etc/nginx/sites-available/admin-routly /etc/nginx/sites-enabled/admin-routly
sudo mkdir -p /var/www/admin.routly.app && sudo chown www-data:www-data /var/www/admin.routly.app
sudo certbot --nginx -d admin.your-domain.com
sudo nginx -t && sudo systemctl reload nginx
```

`/var/www/admin.routly.app` is the default of `ROUTLY_ADMIN_ROOT` above and the
`root` in the vhost; it is a directory name, not an address.

The `api` rate-limit zone the vhost uses is declared once in the `http` block of
`/etc/nginx/nginx.conf` and shared with the product's vhost:

```nginx
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
```

## What is deployed

The bundle carries `build-hash.txt` (a digest of every file in it) and
`build-sha.txt` (the short commit). Both are public, which is deliberate: the
deployed site is the record of what is deployed, so there is no cache to expire
and nothing to keep in step.

```bash
curl -s https://admin.routly.app/build-sha.txt
```

The workflow compares the digest with what is live and does nothing when they
match, because the path filter above is only a proxy for "the console changed" —
a comment or a lockfile bump matches it and produces the same bytes.

## What the backend needs for it

The console is a static bundle, so a release of it needs nothing from the
backend except the API it already serves — with one exception. Storing a
partner's Flespi token encrypts it under `SECRETS_MASTER_KEY`, which the backend
reads from its environment:

```bash
openssl rand -hex 32
```

Without it the console works and `PUT /v1/admin/partners/:id/credential` answers
503 with that sentence; nothing else is affected. It is not rotatable on its
own: the key is an input to every stored token's derivation, so replacing it
makes them unreadable and each partner needs its token stored again. Back it up
with the database, not in it.

## Who can sign in

The console is gated to `SUPER_ADMIN`. A session with any other role reaches the
bundle — it is static, and anybody may fetch it — and then gets a refusal: the
layout asks `/v1/users/me` before it renders anything, and every endpoint behind
it is guarded by `requireSuperAdmin` on the backend regardless. The hostname is
separate from the product's so access to it can be restricted, logged and
revoked separately.
