---
title: "Security checklist"
description: "The settings that must be right before a deployment faces the internet."
sidebar_position: 13
---

# Security checklist

Work through this before exposing a deployment, and again after every upgrade that adds an environment variable.

## Secrets

Generate every secret with `openssl rand -hex 32`: `BETTER_AUTH_SECRET`, the Postgres, Redis and ClickHouse passwords, `SECRETS_MASTER_KEY` (32 bytes minimum, hex or base64), and each provider webhook secret. The backend refuses to boot on an auth secret that is empty, shorter than 32 characters or a published placeholder, and compose fails fast on a missing auth secret or database password: both fail closed by design. Store them in the deployment `.env` with host-only permissions; `SECRETS_MASTER_KEY` is not rotatable in place, a new key cannot open what the old one sealed.

## Switches that must be off

| Variable | Risk if on |
|---|---|
| `SKIP_AUTH`, `SKIP_ADMIN_CHECK`, `ALLOW_UNAUTHENTICATED_INGEST` | Hard-ignored when `NODE_ENV=production`, but their presence in a production `.env` means the next non-production boot is wide open |
| `ALLOW_FLESPI_IP_BYPASS` | Accepts webhooks on source IP from `X-Forwarded-For`, which is client-supplied unless your proxy overwrites it |
| `WEBHOOK_ALLOW_PRIVATE_TARGETS` | Disables the SSRF guard on outbound webhook delivery; enable only for trusted internal endpoints |
| `RBAC_UNGRANTED_USER_ACCESS=organization` | Restores the old behaviour where a grantless `USER` sees the whole fleet; a migration aid, not a setting to keep |

## Exposure

Backend and frontend listen on `127.0.0.1` only; the proxy is the only route in. The bundled nginx answers `/api/metrics` with 404, and `/docs` plus the OpenAPI spec are off unless `ENABLE_API_DOCS=true`. If another ingress fronts the backend, set `METRICS_TOKEN` as well. Alertmanager and Grafana bind to loopback because neither should face the network unauthenticated.

## Network trust

`TRUST_PROXY` defaults to trusting `X-Forwarded-For` only from private peers, which covers a proxy on the same host or compose network. `CORS_ORIGIN` and `BETTER_AUTH_URL` must both name the public URL, or cookies and cross-origin calls break.

## Dependencies and images

Images ship with an SBOM and a build-provenance attestation per image; verify with `gh attestation verify` (see [Upgrades](./upgrades-and-releases.md)). `pnpm audit --audit-level low` runs in CI on every push and weekly, failing on any advisory; only two advisories with no fixed release are ignored by ID. Secret scanning with a pinned gitleaks runs in the same workflow. Dependency updates are made by hand; nothing opens version-update pull requests.

## Reporting a vulnerability

Mail `security@routly.app` with the vulnerability type, affected file paths and version, reproduction steps and proof of concept where possible. Expect a response within 48 hours with a remediation timeline. Do not open a public issue for it.

## Source files

- `.github/SECURITY.md`
- `.env.example`
- `apps/backend/.env.example`
- `apps/backend/src/lib/auth.ts`
- `apps/backend/src/plugins/auth.ts`
- `apps/backend/src/lib/trustProxy.ts`
- `apps/backend/src/services/webhooks/urlGuard.ts`
- `apps/backend/src/plugins/metrics.ts`
- `.github/workflows/security.yml`

## Related

- [Configuration](./configuration.md)
- [Reverse proxy and TLS](./reverse-proxy-and-tls.md)
