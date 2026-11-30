---
title: "FAQ"
description: "Frequently asked questions by audience, each pointing at the page that answers it."
sidebar_position: 8
---

# FAQ

Short answers, each verified against the code. Follow the link for the full explanation.

## End users

**Why is my fleet list empty after I signed in?**
A `USER` with no grants sees nothing. Ask your admin for a vehicle or group grant, or read how access works.
See [Access: users and grants](../user-guide/access-grants.md).

**Why do I see everything / nothing in Setup?**
The whole Setup section needs the `ADMIN` role. Below it the section is hidden, not just disabled.
See [Roles and permissions](./roles-and-permissions.md).

**What can the phone app not change?**
The mobile app signs in with the same accounts and roles, so the same guards apply: anything the API refuses with `403` is unavailable there too.
See [Mobile app overview](../mobile/overview.md).

## Fleet admins

**How do I give someone access to only some vehicles?**
Keep them on the `USER` role and add vehicle or group grants. Group grants include descendant groups, so granting a depot covers its sub-groups.
See [Access: users and grants](../user-guide/access-grants.md).

**How do I stop a rule sending the same alert every few seconds?**
Set `dedupeWindowSec` on the event action (default 300). Repeats inside the window collapse into one alert by database constraint, not by timing luck.
See [Alerts, rules and notifications](../concepts/alerts-and-notifications.md).

**Why can I not edit some event types?**
Seeded types are system rows (`isSystem: true`) shared by every fleet. Tune them per vehicle with an override, or create a custom type.
See [Reference event types](./event-types.md).

**How do I switch a module off?**
Modules are organisation settings an `ADMIN` changes; the menu and the API follow the same flag.
See [Modules, settings and branding](../concepts/modules-and-settings.md).

**Who can send an engine stop?**
Device commands need at least `MANAGER`, and the command log keeps its row even when sending fails, so there is always an answer to who did it.
See [Device commands](../concepts/device-commands.md).

## Operators

**Do I need ClickHouse?**
No for a modest fleet: `docker compose up` defaults to `TELEMETRY_BACKEND=postgres` and needs no ClickHouse container. Use ClickHouse for high-volume ingest or long retention; switching later does not migrate stored points.
See [Storage](../architecture/storage.md).

**What happens if I lose `SECRETS_MASTER_KEY`?**
Stored partner tokens become unreadable and the console says which partner needs a new one. Everything else keeps working.
See [Multi-tenancy: organisations and partners](../architecture/multi-tenancy.md).

**How do I reset a password from the server?**
Run `pnpm ops:reset-password` from `apps/backend/`. For the very first account, `pnpm ops:create-admin` with `ADMIN_EMAIL` and `ADMIN_PASSWORD` set.
See [First admin and single sign-on](../self-hosting/first-admin-and-sso.md).

**How do I turn on single sign-on?**
Set `OIDC_ISSUER` with `OIDC_CLIENT_ID` and `OIDC_CLIENT_SECRET`. Email and password keep working. Sign-up stays off by default, so SSO signs in people who already have an account.
See [First admin and single sign-on](../self-hosting/first-admin-and-sso.md).

**How do I enable email notifications?**
Set `SMTP_HOST` (and usually user, password and sender). With it empty, email is off and notifications stay in the app. Users opt categories in under Settings, and one person gets at most one email per category per 15 minutes by default.
See [Alerts, rules and notifications](../concepts/alerts-and-notifications.md).

**Is it safe to expose `/docs` and `/metrics`?**
The API docs are off in production unless `ENABLE_API_DOCS` is set. `/metrics` needs `METRICS_TOKEN` only when something other than the bundled nginx fronts the backend; with the bundled setup the port is loopback-bound and the path is refused at the proxy.
See [Security checklist](../self-hosting/security-checklist.md).

**Which ports must never face the network?**
Prometheus (`9090`) and Alertmanager (`9093`) have no authentication of their own; production binds them to loopback for that reason. Loki (`3100`) is published on all interfaces in both compose files, so firewall it.
See [Services and ports](./services-and-ports.md).

**How do I back up, and what is included?**
Run `make -C deploy backup` (add `CLICKHOUSE=1` for telemetry). It writes one checksummed archive to `./backups` and keeps 14 by default. Restore verifies the checksum first and asks before dropping.
See [Backups and restore](../self-hosting/backups-and-restore.md).

## Developers and integrators

**How do I regenerate the API client after changing a route?**
Run `pnpm openapi` from `apps/backend/` to rebuild `packages/sdk/openapi.json` from the route schemas, then derive the client from it.
See [The OpenAPI contract](../api/contract.md).

**How do I authenticate a script?**
Mint an API key as an `ADMIN`, give it only the scopes the script needs, and pass it as a bearer token. The key never exceeds its creator's role. For an AI agent acting for a person, see the OAuth flow.
See [API authentication](../api/authentication.md) and [Connecting AI agents](../api/agents.md).

**Where do UI strings go?**
In the i18n catalogue under `apps/frontend/src/i18n/locales/en/`, never as literals in components.
See [Internationalisation](../development/i18n.md).

**Why does lint reject my colour class?**
Raw palette classes (`bg-white`, `text-red-500`) are banned by a GritQL rule: they survive theme swaps and fail contrast. Use semantic tokens (`bg-background`, `text-success`) or categorical hues.
See [Design system](../development/design-system.md).

**How do I run a dangerous script safely?**
Most scripts dry-run by default; add `--apply` to write, and `--org=<slug|id>` when more than one tenant exists. `reset-database.sh` additionally needs `CONFIRM=yes`.
See [Scripts](./scripts.md).

## Source files

- `README.md`
- `docs/runbooks/README.md`
- `.github/CONTRIBUTING.md`
- `.github/SECURITY.md`

## Related

- [Glossary](./glossary.md)
