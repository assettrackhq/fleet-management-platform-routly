---
title: "Reverse proxy and TLS"
description: "Terminate TLS in front of Routly with nginx or Caddy and keep forwarded headers right."
sidebar_position: 7
---

# Reverse proxy and TLS

## Topology

TLS ends at a proxy you run. The default compose file bundles nginx (port 80, no TLS); `deploy/docker-compose.prod.yml` has no proxy at all and its app containers listen on `127.0.0.1` only, so the host-level proxy is the only route in. It forwards `/` to the frontend (`127.0.0.1:3000`) and `/api/` to the backend (`127.0.0.1:3001`, prefix stripped), with larger bodies and longer timeouts on `/api/webhook/`.

## Caddy example

From `docs/deployment.md` (automatic HTTPS):

```bash
your-domain.com {
    reverse_proxy localhost:3000

    handle_path /api/* {
        reverse_proxy localhost:3001
    }

    handle /health {
        reverse_proxy localhost:3001
    }
}
```

## nginx example

`deploy/docker/nginx/nginx-production.conf` is the host-level vhost. Replace the placeholder `fms.example.com` with your hostname in both server blocks and the two certificate paths, issue the certificate (`certbot --nginx -d fms.example.com`), and reload. Moving telemetry from an old host: list both names on `server_name` until the provider's stream is repointed.

## Forwarded headers

Both configs set `X-Forwarded-For` with `$proxy_add_x_forwarded_for`, which appends the observed peer rather than trusting the client's value. The backend's `TRUST_PROXY` defaults to trusting that header only from loopback, link-local and private peers (right for a proxy on the same host or compose network). Set it to `false` to trust nothing, or name explicit addresses or CIDRs. A bare hop count is rejected with a warning and falls back to the default.

This matters beyond logging: the rate limiter keys on the client address for sessionless traffic (every webhook, every sign-in), and the Flespi IP allow-list reads the same value.

## Blocked paths

`/api/metrics` is refused with 404 in both nginx configs (regex, so `/api/metrics/` and re-spellings do not slip past). If anything other than these configs fronts the API, also set `METRICS_TOKEN`: the endpoint is outside the session guard.

`/docs` and the OpenAPI spec are off in production unless `ENABLE_API_DOCS=true`.

## Cookies and CORS

`BETTER_AUTH_URL` and `CORS_ORIGIN` must both name the public URL. The auth cookie is bound to the former; a mismatch breaks sign-in and cross-origin calls. `docker-compose.prod.yml` has no default for either and refuses to start until both are set; `docker-compose.yml` defaults both to `http://localhost`.

## OAuth discovery for AI agents

To let AI agents connect, set `PUBLIC_URL` to the public origin (no path, `https`). Discovery documents live at the origin root, not under `/api`, so the proxy must forward `/.well-known/oauth-` to the backend with the path intact, unlike `/api/*`, whose prefix is stripped. Both bundled nginx configs and the Vite dev proxy do this; a hand-written Caddy or nginx vhost needs the same rule. Everything else under `/.well-known` stays with the frontend. Setting `PUBLIC_URL` also puts Better Auth's own URLs under `PUBLIC_URL/api/auth`. See [Connecting AI agents](../api/agents.md).

## Source files

- `docs/deployment.md`
- `deploy/docker/nginx/nginx.conf`
- `deploy/docker/nginx/nginx-production.conf`
- `apps/backend/src/lib/trustProxy.ts`
- `apps/backend/.env.example`

## Related

- [Security checklist](./security-checklist.md)
- [Rate limits](../api/rate-limits.md)
- [Connecting AI agents](../api/agents.md)
