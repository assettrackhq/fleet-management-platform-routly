---
title: "Admin console overview"
description: "What the SUPER_ADMIN console is for, how to sign in and a map of its pages."
sidebar_position: 1
---

# Admin console overview

The admin console is the platform-level counterpart to the web app. The web app manages one organisation. The console manages all of them: partners, organisations, users, ingest, audit, calculators, sensor mappings and retention. It is a separate static app with its own sidebar of eight destinations.

Only `SUPER_ADMIN` accounts can use it. Sign in with the same email and password as the web app. Any other role signs in and gets an `Access denied` screen with a log-out button, because the layout checks `GET /v1/users/me` before rendering anything. Every endpoint behind it is guarded by `requireSuperAdmin` (or narrower role guards) regardless. There is no sign-up. Accounts are created by another administrator.

## Pages

| Page | What it does |
|---|---|
| [Partners and credentials](./partners.md) | Partner tree, Flespi tokens, channels and the device pool. |
| [Organizations](./organizations.md) | Create organisations and manage their units and users. |
| [Users](./users.md) | Invite, edit, deactivate and sign out users across organisations. |
| [Ingest health](./ingest-health.md) | Which devices report, which vehicles are silent, which devices have no vehicle. |
| [Audit trail](./audit.md) | Searchable log of administrative actions. |
| [Calculators](./calculators.md) | Edit the interval calculators and replay a vehicle over a date range. |
| [Sensor mappings](./sensor-mappings.md) | Map tracker-family parameters to sensor names, with a preview. |
| [Retention](./retention.md) | What each table keeps, what has expired and a manual prune. |

## Where it runs

Production runs at `admin.routly.app`: a static bundle served by nginx with `/api` proxied to the backend on the same host, so the session cookie stays first-party. The hostname is separate from the product's so access to it can be restricted and logged separately. Self-hosters serve the same bundle from their own host.

## Source files

- `apps/admin/src/components/layout/navItems.ts`
- `apps/admin/src/components/layout/AppLayout.tsx`
- `apps/admin/src/components/auth/LoginScreen.tsx`
- `apps/admin/src/providers/AuthProvider.tsx`
- `deploy/README.md`

## Related

- [Organizations](./organizations.md)
- [Partners and credentials](./partners.md)
- [Admin console](../architecture/admin-console.md)
- [Deploying the admin console](../self-hosting/admin-console-deploy.md)
