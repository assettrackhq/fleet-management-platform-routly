---
title: "Roles and permissions"
description: "A matrix of what USER, MANAGER, ADMIN and SUPER_ADMIN can do."
sidebar_position: 4
---

# Roles and permissions

There are four roles, ordered `USER` < `MANAGER` < `ADMIN` < `SUPER_ADMIN`. Every request is also scoped to the caller's organisation: grants and roles never leak across tenants.

## The four roles

| Role | What it means |
|---|---|
| `USER` | Sees only granted vehicles and groups. Reads the fleet; changes nothing. |
| `MANAGER` | Sees the whole organisation. Reads everything and changes fleet data, rules, grants views and device commands. Cannot manage users, API keys, webhooks, event types or settings. |
| `ADMIN` | Manages the organisation: users, grants, API keys, webhooks, event types, sensor mappings, settings and branding, on top of everything a manager can do. |
| `SUPER_ADMIN` | Operates across organisations in the admin console: partners, credentials, allocation, retention and audit. |

## Matrix

`yes` means allowed, `no` means the API answers `403`, `scoped` means limited to granted vehicles and groups.

| Capability | USER | MANAGER | ADMIN | SUPER_ADMIN |
|---|---|---|---|---|
| View fleet, trips, reports, KPI cards | scoped | yes | yes | yes |
| Create and edit vehicles, drivers, groups, geofences | no | yes | yes | yes |
| Manage maintenance plans and records | no | yes | yes | yes |
| Manage event actions (alert rules) | no | yes | yes | yes |
| Acknowledge and resolve alerts | scoped | yes | yes | yes |
| View access grants | no | yes | yes | yes |
| Change access grants | no | no | yes | yes |
| Manage webhooks | no | no | yes | yes |
| Manage API keys | no | no | yes | yes |
| Manage event types and categories | no | no | yes | yes |
| Manage sensor mappings | no | no | yes | yes |
| Change organisation settings and branding | no | no | yes | yes |
| Send device commands | no | yes | yes | yes |
| Manage users of the organisation | no | no | yes | yes |
| Manage organisations, partners, credentials, allocation | no | no | no | yes |
| Inspect cross-organisation audit and retention | no | no | no | yes |

The matrix follows the route guards: fleet routers apply `requireManagerForWrites`, so any `POST`, `PUT`, `PATCH` or `DELETE` needs at least `MANAGER`; `admin/api-keys/index.ts`, `admin/event-types/index.ts`, `admin/sensor-mappings/index.ts`, `admin/settings/index.ts`, `admin/branding/index.ts` and `admin/webhooks/index.ts` require `ADMIN`; grant reads require `MANAGER` while grant writes require `ADMIN`; partner, organisation, allocation, credential, retention and audit routes require `SUPER_ADMIN`. The app menu mirrors this: the whole Setup section needs `ADMIN`, event types need `ADMIN`, and alert rules, access, webhooks and API keys need `MANAGER` or `ADMIN` as listed in `entries.ts`.

## Vehicle scope

`MANAGER`, `ADMIN` and `SUPER_ADMIN` are never restricted by grants: they see every vehicle in the organisation. A `USER` with no grants sees nothing and gets an empty fleet list. A `USER` with at least one grant sees the granted vehicles plus every vehicle in the granted groups, including descendant groups up to ten levels deep. Set `RBAC_UNGRANTED_USER_ACCESS=organization` to restore the old behaviour where an ungranted `USER` sees the whole fleet; remove it again once grants are handed out.

## API keys

A key never exceeds the role of whoever created it: the role is checked at creation, and minting a key needs `ADMIN`, so a manager cannot hand out their own authority. A key acts for its creator: deleting the user revokes their keys. The secret itself is shown once at creation and is not recoverable; only its SHA-256 hash and prefix are stored.

## Scopes on top of roles

An API key or an OAuth access token carries scopes in addition to a role. A role says how much the person may do; a scope says how much this one credential is trusted with. Both checks apply, so a scope never lifts a request past the role, and a role never lifts it past the scopes. Browser sessions carry no scopes and are limited by role alone.

| Scope | Needs a key role of at least |
|---|---|
| `read` | `USER` |
| `write` | `USER` |
| `commands` | `MANAGER` |
| `commands:control` | `ADMIN` |
| `admin` | `ADMIN` |

`commands:control` sits at `ADMIN` although a manager may resume an engine: the same scope also carries `ENGINE_STOP`, `REBOOT` and `CUSTOM`, and a grant that half works is worse than one that is plainly refused. A key cannot be created with a scope above its role. OAuth access tokens can hold `read`, `write`, `commands` and `admin`, never `commands:control`. What each scope allows is in [Connecting AI agents](../api/agents.md).

## Source files

- `apps/backend/src/plugins/tenant.ts`
- `apps/backend/src/lib/rbac/accessControl.ts`
- `apps/backend/src/lib/rbac/vehicleScope.ts`
- `apps/backend/src/lib/rbac/apiScopes.ts`
- `packages/shared/src/scopes.ts`
- `apps/backend/src/routes/admin/grants/index.ts`
- `apps/backend/src/routes/admin/api-keys/index.ts`
- `apps/backend/src/routes/vehicles/commands.ts`
- `apps/frontend/src/components/layout/navItems/entries.ts`
- `apps/backend/src/services/apiKeys/ApiKeyService.ts`

## Related

- [Authentication and access control](../architecture/auth-and-rbac.md)
- [Access: users and grants](../user-guide/access-grants.md)
- [API keys](../concepts/api-keys.md)
- [Connecting AI agents](../api/agents.md)
