---
title: "Admin console"
description: "How the SUPER_ADMIN console is built and shipped, and what it shares with the web app."
sidebar_position: 7
---

# Admin console

The admin console on `admin.routly.app` is a separate Vite + React app for SUPER_ADMIN users only. It exists apart from the web app because its audience and scope differ: it works across organisations, while the web app works inside one.

## What it is

Entry is `apps/admin/src/main.tsx`: `ThemeProvider`, `AuthProvider`, a `QueryClientProvider` (5-minute stale time, one retry) and a TanStack Router with `basepath: '/'`. The console shares `@routly/ui`, `@routly/tokens`, `@routly/auth` and `@routly/sdk` with the web app. Navigation is the single `NAVIGATION` list in `components/layout/navItems.ts`: Partners, Organizations, Users, Ingest health, Audit trail, Calculators, Sensor mappings, Retention.

## Differences from the web app

Strings are English in the components; there is no i18n catalogue. The console talks to the same origin (`/api` proxied to the backend), so the Better Auth session cookie is first-party. Its routes and rail mirror the `/v1/admin/*` surface rather than fleet workflows.

## Auth and access

`AuthProvider` signs in with email and password through the shared Better Auth client. `AppLayout` gates the whole console on SUPER_ADMIN; anything else is turned away client-side. The backend remains the authority: every `/v1/admin/*` route requires `requireSuperAdmin`, so a non-privileged session that reaches the bundle still gets 403 from the API.

## Backend surface

The console calls the `/v1/admin/*` groups: organisations, partners (tree, credentials, inventory, allocation, sync, channels), users, grants, vehicles, audit, fleet health, retention, intervals, sensor mappings, webhooks, API keys, settings, branding, event types and categories, presets. See [Endpoint groups](../api/endpoint-groups.md).

## Shipping

A static bundle served by nginx beside the product on the production host. Two ways to ship, doing the same thing: `.github/workflows/deploy-admin.yml` on pushes to `main` touching `apps/admin/`, `packages/ui`, `packages/tokens` or the lockfile, and `./deploy/ship-admin.sh` for manual deploys and rollbacks. Both keep the last three bundles, so rollback is restoring a copy (`ship-admin.sh --rollback`). See [Deploying the admin console](../self-hosting/admin-console-deploy.md).

## Source files

- `apps/admin/src/main.tsx`, `apps/admin/src/routes/`, `apps/admin/src/components/`
- `apps/admin/src/lib/`, `apps/admin/src/providers/`, `apps/admin/vite.config.ts`
- `deploy/README.md`, `deploy/ship-admin.sh`, `deploy/nginx/`
- `.github/workflows/deploy-admin.yml`, `packages/auth/src/authClient.ts`

## Related

- [Admin console overview](../admin-console/overview.md)
- [Deploying the admin console](../self-hosting/admin-console-deploy.md)
- [Authentication and access control](./auth-and-rbac.md)
