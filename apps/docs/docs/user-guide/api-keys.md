---
title: "API keys"
description: "Create, copy once and revoke API keys."
sidebar_position: 22
---

# API keys

API keys let software act as a user: scripts, imports and integrations that
call the API without a browser. The page lives under Setup and needs the
admin role.

![API keys with roles, expiry and revocation state](/img/screens/api-keys.webp)

## Creating

1. Choose the new key button.
2. Enter a name that says what the key is for.
3. Pick the role. You can only hand out roles up to your own, never above.
4. Choose the scopes, as described below.
5. Optionally set an expiry date, no earlier than tomorrow. A key without
   an expiry lives until revoked.

## Choosing scopes

A role says what the key could ever do. Scopes say what this one key is
trusted with, so give it only what the integration needs. Only Read is ticked
by default.

| Scope | Lets the key |
|---|---|
| Read | View vehicles, trips, reports and everything else its role can see |
| Write | Create, change and delete: geofences, drivers, trips and the like |
| Commands | Send everyday commands to trackers, such as asking for a position |
| Vehicle control | Cut an engine, switch outputs, reboot a tracker, send raw device text |
| Administration | Use the organisation settings, users, webhooks and other admin endpoints, and register or change devices |

A scope the chosen role cannot use is greyed out and says which role it needs:
Commands needs a manager key, Vehicle control and Administration an admin key.
Vehicle control is marked with a warning because it can stop a vehicle, and
every request that uses it must carry an `Idempotency-Key` header. Keys
created before scopes existed keep what their role allowed, except Vehicle
control: tick it on a new key if a script needs it.

## Copying the secret

The secret is shown once, in a dialog after creation. Copy it immediately
into your system. It cannot be displayed again; if it is lost, revoke the
key and create a new one.

## Revoking

The list shows each key as live, expired or revoked. Revoking asks for
confirmation and takes effect immediately: calls with that key fail from
then on. Expired keys stay listed for the record but no longer work.

## Source files

- `apps/frontend/src/app/dashboard/admin/api-keys/page.tsx`
- `apps/frontend/src/app/dashboard/admin/api-keys/components/`
- `apps/frontend/src/app/dashboard/admin/api-keys/hooks.ts`
- `apps/frontend/src/app/dashboard/admin/api-keys/components/ScopePicker.tsx`
- `apps/frontend/src/components/ui/SecretReveal.tsx`

## Related

- [Access: users and grants](./access-grants.md)
- [API authentication](../api/authentication.md)
- [Connecting AI agents](../api/agents.md)
