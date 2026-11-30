---
title: "Deploying the admin console"
description: "Ship the static SUPER_ADMIN console beside the product."
sidebar_position: 14
---

# Deploying the admin console

The console is a static bundle served by nginx, with `/api` proxied to the backend on the same host so the Better Auth session cookie stays first-party. It is roughly 660 kB of files: no image, no registry push, no compose service.

## Two ways to ship

| Way | What | When |
|---|---|---|
| `.github/workflows/deploy-admin.yml` | On a push to `main` touching `apps/admin/`, `packages/ui`, `packages/tokens` or the lockfile | Normally |
| `./deploy/ship-admin.sh` | Builds `origin/main` locally, copies the bundle over SSH | No CI credentials, Actions stopped, or a rollback that should not wait for a build |

Both keep the previous bundle as `/var/www/admin.routly.app.bak-<timestamp>` and keep the three most recent; the copy is the rollback:

```bash
./deploy/ship-admin.sh --rollback
```

The workflow needs three repository secrets (`TS_OAUTH_CLIENT_ID`, `TS_OAUTH_SECRET`, `ADMIN_DEPLOY_SSH_KEY`); with none set it publishes nothing and the script is the way. The bundle carries `build-hash.txt` and `build-sha.txt`, both public, so the live site is the record of what is deployed. The full procedure is [deploy/README](https://github.com/assettrackhq/fleet-management-platform-routly/blob/main/deploy/README.md).

## One-time server setup

```bash
sudo cp deploy/nginx/admin.example.com.conf /etc/nginx/sites-available/admin-routly
sudo sed -i 's/admin\.example\.com/admin.your-domain.com/g' /etc/nginx/sites-available/admin-routly
sudo ln -sf /etc/nginx/sites-available/admin-routly /etc/nginx/sites-enabled/admin-routly
sudo mkdir -p /var/www/admin.routly.app && sudo chown www-data:www-data /var/www/admin.routly.app
sudo certbot --nginx -d admin.your-domain.com
sudo nginx -t && sudo systemctl reload nginx
```

The vhost in `deploy/nginx/` names `admin.example.com` as a placeholder for the console's hostname; `/var/www/admin.routly.app` is the default of `ROUTLY_ADMIN_ROOT`, a directory name rather than an address. The `api` rate-limit zone it uses is declared once in the `http` block of the host's `nginx.conf`.

## Backend requirements

A console release needs nothing from the backend except the API it already serves, with one exception: storing a partner's Flespi token encrypts it under `SECRETS_MASTER_KEY`. Without it the console works and `PUT /v1/admin/partners/:id/credential` answers 503; nothing else is affected. Back the key up with the database, not in it.

## Who can sign in

`SUPER_ADMIN` only. Anyone may fetch the bundle (it is static), but the layout asks `/v1/users/me` before rendering, and every endpoint behind it is guarded by `requireSuperAdmin` on the backend. The separate hostname exists so access to it can be restricted, logged and revoked independently of the product.

## Source files

- `deploy/README.md`
- `deploy/ship-admin.sh`
- `deploy/nginx/`
- `.github/workflows/deploy-admin.yml`
- `apps/admin/vite.config.ts`
- `apps/admin/.env.example`

## Related

- [Admin console overview](../admin-console/overview.md)
- [Admin console](../architecture/admin-console.md)
