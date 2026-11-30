---
title: "Audit trail"
description: "Search the audit log of administrative actions."
sidebar_position: 6
---

# Audit trail

The page lists audit entries newest first, 50 per page. Reads are scoped to the caller's organisation and include unattributed older rows. There is no endpoint that edits or deletes a row. Retention is enforced by scheduled pruning, not by the API.

## Filters

Two filters: action (populated from `GET /v1/admin/audit/actions`) and result (`Any result`, `Success`, `Failed`). The API additionally accepts `actorId`, `apiKeyId`, `from` and `to`, but the console exposes only action and result.

## Reading an entry

Each row shows when, who (email and IP, or `not identified`; an entry made with an API key or by a connected agent says so and names the key or the OAuth client), the action name, the target (name or id with its type) and the result with a reason on failure. Rows with before and after data expand to show both as JSON. Typical entries are user creation, role and status changes, credential storage and retention prunes.

## Retention

Audit rows fall under the `AuditLog` retention rule: 90 days, deleted only when pruning is switched on. See the retention page for the switch.

## Source files

- `apps/admin/src/components/audit/AuditPage.tsx`
- `apps/admin/src/hooks/useAudit.ts`
- `apps/backend/src/routes/admin/audit.ts`

## Related

- [Retention](./retention.md)
- [Audit trail](../concepts/audit-trail.md)
