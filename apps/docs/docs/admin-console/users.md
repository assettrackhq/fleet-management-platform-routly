---
title: "Users"
description: "Invite, edit, deactivate users and reset sessions across organisations."
sidebar_position: 4
---

# Users

The table lists accounts across all organisations with organisation, role, last sign-in (`never` for unused accounts) and live session count. Search matches name and email. Roles are `USER`, `MANAGER`, `ADMIN` and `SUPER_ADMIN`.

## Inviting

The `Invite` dialog asks for name, email, a temporary password of at least 8 characters, organisation and role. There is no mail sender, so the password is handed over out of band. On an organisation's detail page the picker is hidden and the account lands in that organisation.

## Editing

The pencil dialog edits name and email only, and sends only what changed. Changing the email changes what the person signs in with. Role is changed from the row's own select, deliberately separate: it is the change a security review looks for. Every write is audited.

Deactivating sets `isActive` to false and closes every session in the same transaction, so a held token does not keep working. Reactivating is an ordinary update. `Sign out` closes all sessions without deactivating. Role or status changes also end sessions, as covered by `adminUsersSession.test.ts`.

## Passwords

To set a password without the console, run the backend script with the account's address and the new password:

```bash
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-strong-password' pnpm --filter @routly/backend ops:reset-password
```

The script hashes with the same function sign-in verifies against, then re-reads and verifies, so success means the login works.

On failure the dialog shows the server message verbatim. A duplicate email or an unknown organisation is rejected with a `400`.

## Source files

- `apps/admin/src/components/users/UsersPage.tsx`
- `apps/admin/src/components/users/InviteUserDialog.tsx`
- `apps/admin/src/components/users/EditUserDialog.tsx`
- `apps/admin/src/hooks/useUsers.ts`
- `apps/admin/src/hooks/useUserActions.ts`
- `apps/backend/src/routes/admin/users/index.ts`
- `apps/backend/src/routes/admin/users/handlers.ts`
- `apps/backend/src/routes/admin/users/schemas.ts`
- `apps/backend/src/test/integration/adminUsersSession.test.ts`

## Related

- [Authentication and access control](../architecture/auth-and-rbac.md)
- [First admin and single sign-on](../self-hosting/first-admin-and-sso.md)
