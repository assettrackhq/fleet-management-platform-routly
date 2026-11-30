---
title: "Audit trail"
description: "What is audited, where the log is stored, who can read it and how long it is kept."
sidebar_position: 23
---

# Audit trail

The audit trail records who changed what. `auditLog` writes an `AuditLog` row with the actor, the action, the target, metadata, request id, and IP. Rows are append-only: nothing updates or deletes them except retention pruning.

## What is recorded

`AuditAction` values and where they are emitted:

| Action | Source |
|---|---|
| `auth.login.success`, `auth.login.failure`, `auth.logout`, `auth.token.refresh` | auth plugin |
| `user.created`, `user.updated`, `user.deleted`, `user.role.changed` | user management |
| `vehicle.created`, `vehicle.updated`, `vehicle.deleted` | vehicle CRUD |
| `settings.changed`, `branding.updated` | settings and branding |
| `report.generated`, `report.exported`, `data.exported` | reports and exports |
| `apikey.created`, `apikey.revoked` | API key management |
| `job.created` | background jobs queued through `/v1/jobs` |
| `oauth.app_revoked` | a person disconnecting a connected app |
| `webhook.configured` | webhook subscriptions |
| `device.command.sent` | device commands |
| `partner.created`, `partner.updated`, `partner.deleted`, `partner.credential.set`, `partner.credential.removed`, `partner.inventory.synced` | partners |
| `device.allocated`, `device.deallocated` | device allocation |

## Fields and actors

The actor is built by `buildAuditActor` from the request: user id, role, and organisation. The row also records how the action was taken: `actorType` is `USER` for a person, `API_KEY` for a call made with an API key (with `apiKeyId`) and `OAUTH_CLIENT` for an AI agent connected through OAuth (with `oauthClientId`). The actor id stays the person who issued the key or approved the app, so a search for what that person did still finds it. The row stores the target (type and id), free-form metadata, the request id for correlating with server logs, and the IP address.

## Reading it

The admin console audit page lists rows with filters and pagination. The backing read API is the admin audit route with the same filters. Access requires an admin role.

## Retention

Audit rows are pruned after 90 days (`RETENTION_RULES`) when `RETENTION_ENABLED` is set. Export what you must keep before it ages out.

## Source files

- `apps/backend/prisma/schema.prisma`: model `AuditLog`
- `apps/backend/src/lib/logger/audit.ts`: `AuditAction`, `auditLog`, `buildAuditActor`
- `apps/backend/src/plugins/betterAuth.audit.ts`: auth events
- `apps/backend/src/routes/admin/audit.ts`: read API
- `apps/backend/src/services/retention.ts`: `AuditLog` retention rule, 90 days

## Related

- [Audit trail](../admin-console/audit.md)
- [Data retention](../self-hosting/data-retention.md)
