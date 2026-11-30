---
title: "API authentication"
description: "Authenticate with a session cookie, a bearer session token, a scoped API key or an OAuth access token."
sidebar_position: 2
---

# API authentication

The API accepts three credentials: a Better Auth session for people, an API key for scripts and services, and an OAuth access token for AI agents acting for a person. The credential is told apart by its prefix: a value starting with `rk_` is an API key, one starting with `routly_at_` is an OAuth access token, and anything else in the `Authorization` header falls through to the session check.

## Choosing a method

| Method | Send | Use for |
|---|---|---|
| API key | `x-api-key: rk_...` or `Authorization: Bearer rk_...` | Servers, scripts, integrations |
| Session cookie | Cookie set by sign-in under `/auth` | Browsers |
| Bearer session token | `Authorization: Bearer <session-token>` | Mobile and other non-browser clients |
| OAuth access token | `Authorization: Bearer routly_at_...` | AI agents (MCP clients) connected by a person |

## API keys

Create a key under Setup → API keys. Only a signed-in person can manage keys: even an `ADMIN` key cannot create or revoke one, so revoking a leaked key closes the incident. The full token is shown once at creation; afterwards only its `rk_` prefix plus eight characters is stored for display. A key acts as the person who created it, at the role it was given, which is at most the creator's own role. Keys can carry an optional `expiresAt` timestamp; an expired or revoked key is rejected with `401`.

```bash
curl -H "Authorization: Bearer rk_your_api_key" http://localhost:3001/v1/vehicles
```

Both headers work. `x-api-key` suits consoles and curl examples; `Authorization: Bearer` suits generated clients and is what the SDK sends.

### Scopes

A key also carries scopes, which say what it is trusted with on top of its role: `read`, `write`, `commands`, `commands:control` and `admin`. A new key gets `read` unless more are chosen. The scope is decided from the request: `GET` needs `read`, any other method needs `write`, and everything under `/v1/admin`, plus writes to analysis profiles, devices, device types and trip and fuel recalculations, needs `admin`. A request without the scope it needs returns `403` with `FORBIDDEN`, and `detail` names the scope. Browser sessions carry no scopes and are limited by role alone. The table of scopes, the control commands and the creation rules are in [API keys](../concepts/api-keys.md) and [Connecting AI agents](./agents.md).

## OAuth for agents

An AI agent can connect without a key. It follows OAuth 2.1 with the authorization code flow, PKCE `S256` and a client that identifies itself with an HTTPS metadata document. The person approves on a consent page and the agent receives a `routly_at_` access token that lasts an hour. The token acts as that person, at their role, limited to the scopes they granted: `read`, `write`, `commands` and `admin`. `commands:control` is never offered through OAuth.

OAuth is on only when the operator sets `PUBLIC_URL`. Discovery is public and lives at the origin root, not under `/api`:

- `GET /.well-known/oauth-protected-resource/api` names the API as the resource, the authorization server and the scopes on offer. The bare path `/.well-known/oauth-protected-resource` answers the same.
- `GET /.well-known/oauth-authorization-server` lists the authorization and token endpoints. The path `/.well-known/oauth-authorization-server/api/auth` answers the same.

Both answer `404` when `PUBLIC_URL` is not set. People manage the apps they have connected under Profile, or through `GET /v1/users/me/connected-apps`; see [Connecting AI agents](./agents.md) for the whole flow.

## Sessions

Sign in through the Better Auth handler mounted at `/auth` with email and password. The browser client keeps the session in a cookie. To find out which sign-in methods a deployment offers before signing in, call the public `GET /v1/auth/providers`, which returns flags such as `{ "password": true, "sso": { "enabled": false } }`. Non-browser clients send the session token as a bearer token instead of a cookie.

## Public routes

These paths run without a credential, matched by prefix:

- `/health` — liveness and readiness probes
- `/webhook` — telemetry intake, which authenticates per provider instead
- `/docs` — Swagger UI and the JSON document
- `/metrics`, `/uploads` — operations and file serving
- `/auth` — the sign-in handler itself
- `/v1/auth/providers` — the sign-in method list
- `/.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server` — OAuth discovery for agents

Provider webhooks authenticate with per-provider secrets or signatures, described in [Ingest webhooks](./ingest-webhooks.md).

## Roles and tenancy

Every authenticated request is scoped to the caller's organisation, role and vehicle grants. A `USER` sees only granted vehicles, and filters such as `vehicleId` are narrowed to that scope. See [Roles and permissions](../reference/roles-and-permissions.md).

## Failure responses

Failures use the RFC 7807 body described in [API conventions](./conventions.md). A missing, invalid, expired or revoked credential returns `401` with error code `UNAUTHORIZED`; an authenticated caller without the required role or grant returns `403` with `FORBIDDEN`. Check the `detail` field for the reason, for example `Invalid, expired or revoked API key` or `Invalid, expired or revoked access token`.

When OAuth is on, a `401` also carries a `WWW-Authenticate` header that tells an agent where to sign in:

```text
WWW-Authenticate: Bearer resource_metadata="https://fms.example.com/.well-known/oauth-protected-resource/api"
```

If the request did carry a bearer token, the header adds `error="invalid_token"` so the client refreshes or re-authorizes instead of retrying. With OAuth off there is no header. A key or token that lacks the scope for a request is not a `401`: it returns `403`, as above.

## Source files

- `apps/backend/src/plugins/auth.ts`
- `apps/backend/src/lib/authExclusions.ts`
- `apps/backend/src/plugins/errorHandler.ts`
- `apps/backend/src/lib/rbac/apiScopes.ts`
- `apps/backend/src/lib/oauth/challenge.ts`
- `apps/backend/src/lib/oauth/config.ts`
- `apps/backend/src/services/oauth/verifyAccessToken.ts`
- `apps/backend/src/routes/oauth/wellKnown.ts`
- `apps/backend/src/plugins.ts`
- `apps/backend/src/services/apiKeys/token.ts`
- `apps/backend/src/routes/admin/api-keys/index.ts`
- `apps/backend/src/routes/auth/providers.ts`
- `packages/sdk/src/client.ts`

## Related

- [API keys](../concepts/api-keys.md)
- [Connecting AI agents](./agents.md)
- [Authentication and access control](../architecture/auth-and-rbac.md)
- [Roles and permissions](../reference/roles-and-permissions.md)
