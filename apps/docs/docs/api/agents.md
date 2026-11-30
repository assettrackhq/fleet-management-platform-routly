---
title: "Connecting AI agents"
description: "Let an AI agent or script use the API safely: OAuth for MCP clients, scoped keys, Idempotency-Key, rate-limit headers and async jobs."
sidebar_position: 9
---

# Connecting AI agents

An AI agent calls the same API as every other client. What makes it safe to hand one to an agent is the set of limits around it: scopes that narrow what a credential may do, an `Idempotency-Key` that makes a retry harmless, rate-limit headers the agent can pace itself with, and background jobs for work that outlives a request. This page covers each, with the two ways to authenticate an agent.

Routly does not ship an MCP server. It provides the OAuth server and the OpenAPI document (every operation has an `operationId` and a `summary`), so an MCP client, or an MCP server built on the API, can connect and generate its tools from `packages/sdk/openapi.json`.

## Two ways to authenticate

| Method | Use when | Acts as | Scopes |
|---|---|---|---|
| OAuth access token | A person connects an MCP client such as Claude or ChatGPT | The person who approved it | Chosen on the consent page: `read`, `write`, `commands`, `admin` |
| API key | A script or a server you run, with no person present | The person who issued the key, at the key's role | Chosen when the key is created, `commands:control` included |

Both are limited by the role of the person behind them. A scope never lifts a request past that role.

## Connect through OAuth

OAuth is on only when `PUBLIC_URL` is set on the backend. Without it the discovery documents answer `404` and a `routly_at_` token is refused. The operator sets it to the origin people open in a browser, for example `https://fms.example.com`; see [Environment variables](../reference/environment-variables.md).

An MCP client needs no Routly-specific setup beyond the API URL. It finds the rest itself:

1. The client calls the API without a token and gets `401` with a `WWW-Authenticate` header pointing at the resource metadata.
2. It reads `GET /.well-known/oauth-protected-resource/api`, which names the authorization server and the scopes on offer.
3. It reads `GET /.well-known/oauth-authorization-server` for the endpoints, `/api/auth/oauth2/authorize` and `/api/auth/oauth2/token`.
4. It sends the person's browser to the authorization endpoint. The person signs in if needed, sees the consent page at `/oauth/consent`, and chooses Allow or Deny.
5. The client exchanges the code for tokens and sends `Authorization: Bearer routly_at_...` on every call.

```bash
curl -i https://fms.example.com/api/v1/vehicles
# HTTP/1.1 401 Unauthorized
# WWW-Authenticate: Bearer resource_metadata="https://fms.example.com/.well-known/oauth-protected-resource/api"

curl https://fms.example.com/.well-known/oauth-protected-resource/api
```

The rules of the flow:

- Authorization code with PKCE `S256` only. There is no client-credentials grant: a machine acting for nobody uses an API key.
- Clients identify themselves with a Client ID Metadata Document: the `client_id` is an HTTPS URL that serves the client's name, logo and redirect URIs. Dynamic client registration is off, and the client-management endpoints answer `404` to everyone, so nobody can register a client on the server. The consent page always shows the host of the `client_id` and of the `redirect_uri`, and marks the app's name and logo as its own unverified description.
- Access tokens are opaque, start with `routly_at_`, last one hour and are issued for one audience, the API at `PUBLIC_URL/api`. A token for another resource is refused.
- Asking for the `offline_access` scope returns a refresh token (`routly_rt_`, valid 30 days). Refresh tokens rotate: presenting an already used one again is treated as theft and ends that chain of tokens.
- A client can ask only for `read`, `write`, `commands` and `admin`. `commands:control` is never offered, so an agent connected through OAuth can never stop an engine.
- An agent acts with the role of the person who approved it, capped at `ADMIN`: a `SUPER_ADMIN` never lends platform-wide access to a token.

A person sees every connected agent under Profile, Connected apps, and Disconnect revokes its access and refresh tokens at once. The next request from the agent answers `401`. Changing your password, signing out everywhere, or an administrator revoking your sessions or deactivating you also revokes every agent's tokens; the apps reconnect when you sign in and approve them again. The same list is `GET /v1/users/me/connected-apps` and `DELETE /v1/users/me/connected-apps/{id}`, open to a signed-in person only: a key or an agent token gets `403`.

A token the server refuses answers `401` with `error="invalid_token"` added to the challenge, so the client refreshes or re-authorizes instead of retrying.

## Scopes

A scope is decided from the method and path, so a new route is covered the day it exists.

| Scope | Allows |
|---|---|
| `read` | `GET`, `HEAD` and `OPTIONS` requests. Also `POST /v1/reports/generate`, `POST /v1/reports/export` and `POST /v1/jobs`, which compute from fleet data and change nothing |
| `write` | Every other method |
| `commands` | Sending a device command, on top of `write` |
| `commands:control` | Engine stop and resume, digital outputs, reboot and raw device text. Implies `commands` |
| `admin` | Everything under `/v1/admin`, reads included, and writes to `/v1/analysis-profiles`, `/v1/devices`, `/v1/device-types`, `/v1/trips/recalculations` and `/v1/fuel/recalculations` |

A request without the scope answers `403`, and `detail` names it: `This credential lacks the 'write' scope required for this request`. Browser sessions carry no scopes and are limited by role alone. The role guards still run after the scope check.

The control commands are `ENGINE_STOP`, `ENGINE_RESUME`, `OUTPUT_ON`, `OUTPUT_OFF`, `REBOOT` and `CUSTOM`. Sent with a credential that holds scopes, they need `commands:control` and an `Idempotency-Key` header, or the request answers `400`. See [API keys](../concepts/api-keys.md) for which role may hold which scope.

## Idempotency-Key

An agent that times out does not know whether its write landed. Send an `Idempotency-Key` on a `POST` or `PATCH` and a retry becomes safe:

```bash
curl -X POST https://fms.example.com/api/v1/vehicles/VEHICLE_ID/commands \
  -H "Authorization: Bearer rk_your_api_key" \
  -H "Idempotency-Key: resume-van-12-2026-10-06" \
  -H "Content-Type: application/json" \
  -d '{"type": "ENGINE_RESUME"}'
```

| Situation | Answer |
|---|---|
| First use of the key | The request runs and its answer is kept for 24 hours |
| Same key, same body, finished | The kept answer, with `Idempotent-Replayed: true`. Nothing runs twice |
| Same key, same body, still running | `409`, `IDEMPOTENCY_REQUEST_IN_PROGRESS`, with `Retry-After: 1` |
| Same key, different body | `422`, `IDEMPOTENCY_KEY_REUSED` |
| Header repeated, empty or not 1 to 255 printable ASCII characters | `400`, `INVALID_IDEMPOTENCY_KEY` |

A key is scoped to the organisation, the credential, the method and the URL, so two callers choosing the same key never collide. A `5xx` answer, a `409`, `423` or `429` (which only say "not now"), a body over 1 MB and a file download are not kept, and a retry simply runs again. When Redis is unreachable the header is ignored and the request runs as it would without it, except a control command sent with a credential that holds scopes: that answers `503`, because the key it must carry could not stop a retry from running twice. Retry it with the same key.

## Rate limits

Each key and each OAuth token has its own budget, and every response carries headers that say what is left of it. Read `ratelimit` (`"api";r=99;t=57`: 99 requests remain, the window resets in 57 seconds) to pace a loop instead of hitting the wall; at zero the next request answers `429` with a `retry-after` header. The headers, budgets and the `429` body are in [Rate limits](./rate-limits.md).

## Long work as a job

A report over a year of data for a large fleet can outlast a gateway timeout. `POST /v1/jobs` queues it and answers `202` at once. Needs `read`; the job runs with your access, checked at creation.

```bash
curl -X POST https://fms.example.com/api/v1/jobs \
  -H "Authorization: Bearer rk_your_api_key" \
  -H "Idempotency-Key: weekly-fuel-2026-w40" \
  -H "Content-Type: application/json" \
  -d '{"kind": "report.export", "input": {"reportType": "OBJECTS", "rowGroupBy": "VEHICLE", "from": "2026-09-01T00:00:00Z", "to": "2026-09-30T23:59:59Z", "format": "csv"}}'
```

`kind` is `report.generate` (rows as JSON) or `report.export` (a `csv`, `xlsx` or `pdf` file). `input` is exactly the body of the matching synchronous endpoint. The `202` carries a `Location` header and the job:

```bash
curl -H "Authorization: Bearer rk_your_api_key" https://fms.example.com/api/v1/jobs/JOB_ID
curl -H "Authorization: Bearer rk_your_api_key" -OJ https://fms.example.com/api/v1/jobs/JOB_ID/result
```

Poll `GET /v1/jobs/{id}` every few seconds. `status` goes `QUEUED`, `RUNNING`, then `SUCCEEDED` or `FAILED`; a failed job carries an RFC 7807 `error`. `GET /v1/jobs/{id}/result` returns the file or the report JSON, and answers `409` while the job is `QUEUED` or `RUNNING` (with `Retry-After: 2`) and for a failed job.

- Jobs are private to the person who created them. Another user gets `404`, and an API key sees the jobs of the person who issued it.
- A job and its result are deleted 24 hours after it finishes. A job still `RUNNING` after 15 minutes is failed with `JOB_ABANDONED`: create it again.
- `GET /v1/jobs` lists your jobs, with `status` and `kind` filters.
- An organisation may have at most 10 jobs `QUEUED` or `RUNNING` at once. The next answers `429` with `TOO_MANY_ACTIVE_JOBS` and `Retry-After: 30`.
- The worker runs inside the backend and is on by default. An operator can set `JOB_RUNNER=false` on an instance that should serve requests only; at least one instance must run it, or jobs stay `QUEUED`.

## Audit

Every audited action records who acted: `USER`, `API_KEY` or `OAUTH_CLIENT`, with the key id or the OAuth client id. `userId` stays the person who issued the credential. The admin console audit page shows an entry made through a key or an agent as such. Creating a job is `job.created`, and running it records `report.generated` or `report.exported` as the synchronous endpoints do. Approving an app on the consent page is `oauth.app_authorized` and disconnecting it is `oauth.app_revoked`.

## Source files

- `packages/shared/src/scopes.ts`
- `apps/backend/src/lib/rbac/apiScopes.ts`
- `apps/backend/src/lib/oauth/config.ts`
- `apps/backend/src/lib/oauth/challenge.ts`
- `apps/backend/src/lib/oauth/provider.ts`
- `apps/backend/src/services/oauth/verifyAccessToken.ts`
- `apps/backend/src/routes/oauth/wellKnown.ts`
- `apps/backend/src/routes/oauth/connectedApps.ts`
- `apps/backend/src/plugins/idempotency.ts`
- `apps/backend/src/services/idempotency/key.ts`
- `apps/backend/src/plugins/rateLimit.headers.ts`
- `apps/backend/src/routes/jobs/index.ts`
- `apps/backend/src/services/jobs/runner.ts`
- `apps/backend/src/plugins/jobRunner.ts`
- `apps/backend/src/lib/logger/audit.ts`

## Related

- [API authentication](./authentication.md)
- [API keys](../concepts/api-keys.md)
- [Rate limits](./rate-limits.md)
- [Roles and permissions](../reference/roles-and-permissions.md)
- [Device commands](../concepts/device-commands.md)
