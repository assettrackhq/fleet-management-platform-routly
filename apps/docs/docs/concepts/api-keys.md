---
title: "API keys"
description: "Machine credentials: format, role cap, scopes, one-time display, last-used tracking and revocation."
sidebar_position: 21
---

# API keys

An API key is a machine credential: 32 random bytes, base64url, prefixed with `rk_` (`API_KEY_PREFIX`). Only a SHA-256 hash is stored; the token itself is shown once at creation through a one-time reveal. Lists show the prefix plus eight characters, enough to recognise a key without exposing it.

## Role and ownership

A key acts with a fixed role never above its creator, capped at `ADMIN`. If the creator is later demoted below the key's role, the key acts at the creator's new role; a promotion never raises it. Keys cannot administer keys, so a leaked key cannot mint its own replacement. A key belongs to a user and is removed with them. Expiry is optional; absent means it does not expire on its own. Revocation sets `revokedAt`; keys are revoked rather than deleted so the audit trail keeps them.

## Scopes

A role says how much a person may do. A scope says how much one key is trusted with, so a reporting script can hold a key that reads the fleet and nothing else. Both checks apply: a scope never lifts a request past the key's role. The scopes are listed in `API_SCOPES`:

| Scope | Allows | Lowest key role |
|---|---|---|
| `read` | `GET` requests, plus the report and job `POST`s that only compute | `USER` |
| `write` | Every other method | `USER` |
| `commands` | Sending a device command, on top of `write` | `MANAGER` |
| `commands:control` | Engine stop and resume, digital outputs, reboot, raw device text. Implies `commands` | `ADMIN` |
| `admin` | Everything under `/v1/admin`, and writes to analysis profiles, devices, device types and trip and fuel recalculations | `ADMIN` |

A key is created with at least one scope and gets `read` when none is given. A scope above the key's role is refused with `400` at creation, naming the role it needs, rather than stored as a promise the API would not keep. A request without the scope it needs answers `403`. The full rules, with the control commands, are in [Connecting AI agents](../api/agents.md).

Keys that existed before scopes were introduced were given the scopes their role allowed, without `commands:control`: `USER` got `read` and `write`, `MANAGER` added `commands`, and `ADMIN` and `SUPER_ADMIN` added `commands` and `admin`. Stopping an engine with an old key now needs a new key that was given `commands:control` on purpose.

## Using a key

Send the key as `x-api-key` or as `` `Authorization: Bearer rk_...` `` (`readApiKeyHeader` accepts both):

```bash
curl -H "x-api-key: rk_your_api_key" https://api.example.com/v1/vehicles
```

```ts
import { Routly } from '@routly/sdk';

const client = new Routly({ apiKey: 'rk_your_api_key' });
```

## Who may create

Creation requires `ADMIN` and above, and a signed-in person: a request made with an API key or an OAuth token cannot create or revoke keys, so a leaked credential cannot mint its own replacement. A key hands out its holder's authority to a script, so minting is restricted the same way user administration is.

## Audit and limits

`lastUsedAt` is written at most once a minute to avoid a write per request. Creation and revocation emit `apikey.created` and `apikey.revoked` audit events; creation records the role and scopes. An action taken with a key is audited with `actorType` `API_KEY` and the key's id, while `userId` stays the person who issued it. Rate limits apply to key-authenticated requests like any other.

## Source files

- `apps/backend/prisma/schema.prisma`: model `ApiKey`
- `apps/backend/src/services/apiKeys/token.ts`: prefix `rk_`, 32 bytes base64url, hashing, `readApiKeyHeader`
- `apps/backend/src/services/apiKeys/ApiKeyService.ts`: create, resolve, revoke, last-used throttle
- `packages/shared/src/scopes.ts`: `API_SCOPES`, `SCOPE_MIN_ROLE`, `CONTROL_COMMAND_TYPES`
- `apps/backend/src/lib/rbac/apiScopes.ts`: which scope a request needs
- `apps/backend/src/routes/admin/api-keys/index.ts`: management endpoints, role cap, scope checks
- `apps/backend/src/routes/admin/api-keys/schemas.ts`: create body, default scope
- `apps/backend/prisma/migrations/`: the `agent_ready` migration, which backfills scopes
- `apps/backend/src/plugins/auth.ts`: how a request with a key is authenticated

## Related

- [API authentication](../api/authentication.md)
- [Connecting AI agents](../api/agents.md)
- [Package: @routly/sdk](../packages/sdk.md)
- [API keys](../user-guide/api-keys.md)
