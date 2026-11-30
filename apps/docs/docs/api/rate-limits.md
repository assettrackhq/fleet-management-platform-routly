---
title: "Rate limits"
description: "Request budgets per client, the special webhook and admin buckets and how the client address is decided."
sidebar_position: 4
---

# Rate limits

## Defaults

Three buckets apply per time window, configured by environment variables:

| Bucket | Default | Variable | Applies to |
|---|---|---|---|
| API | `100` requests per minute | `RATE_LIMIT_MAX` | Every `/v1` route |
| Webhook | `1000` requests per minute | `WEBHOOK_RATE_LIMIT_MAX` | `/webhook/*` telemetry intake |
| Admin | `30` requests per minute | `ADMIN_RATE_LIMIT_MAX` | Any path containing `/admin/` |

The window is `RATE_LIMIT_WINDOW`, default `'1 minute'`. Health and docs paths are excluded from throttling in practice with an effectively unlimited budget.

A request is charged to its credential, not its address: the limiter hashes the API key (from either header), the bearer token (a session or an OAuth access token) or the session cookie, and keys the bucket on that hash. Each key or agent therefore has its own budget. Requests without a credential fall back to the client IP. Webhooks have no session, so they are always keyed by IP.

Counters live in Redis, so a limit holds across instances and restarts. When Redis is unreachable each instance counts in its own memory, which loosens the limit by the number of instances.

## Headers

Every response the limiter covers carries the `x-ratelimit-limit`, `x-ratelimit-remaining` and `x-ratelimit-reset` headers, and the IETF pair beside them. `ratelimit-policy` names the budget and its size, `ratelimit` says what is left and when it resets, so a client can slow down before it is refused:

```text
ratelimit-policy: "api";q=100;w=60
ratelimit: "api";r=99;t=57
```

The policy name is `api`, `admin` or `webhook`, matching the three buckets above.

## The 429 response

An over-budget request returns `429` with an RFC 7807 body carrying error code `RATE_LIMIT_EXCEEDED` and a `retryAfter` field in seconds. The `detail` message repeats the wait, and the response carries the headers above and `retry-after`. Back off for the stated delay rather than retrying immediately.

```json
{
  "type": "https://httpstatuses.com/429",
  "title": "Too Many Requests",
  "status": 429,
  "detail": "Rate limit exceeded. Try again in 42 seconds.",
  "errorCode": "RATE_LIMIT_EXCEEDED",
  "retryAfter": 42
}
```

## Behind a proxy

The IP fallback reads `request.ip`, which behind nginx comes from `X-Forwarded-For`. `TRUST_PROXY` controls which hops are believed: unset trusts only loopback, link-local and private peers, which covers nginx on the same host or compose network. Set it to `false` to trust nothing, `true` only when nothing but a controlled proxy can reach the process, or a list of addresses or CIDRs otherwise. A bare hop count is ignored and falls back to the default. Without a correct setting, clients behind one NAT share a bucket, or a forged header mints a fresh bucket per request.

## Allowlist

`RATE_LIMIT_ALLOWLIST` is a comma-separated list of IPs exempt from limiting, default `127.0.0.1`. Use it for local probes and health checks, not for application traffic.

## Source files

- `apps/backend/src/plugins/rateLimit.ts`
- `apps/backend/src/plugins/rateLimit.key.ts`
- `apps/backend/src/plugins/rateLimit.headers.ts`
- `apps/backend/src/plugins/rateLimit.store.ts`
- `apps/backend/src/lib/trustProxy.ts`
- `apps/backend/src/plugins/__tests__/rateLimitKey.test.ts`
- `apps/backend/.env.example`

## Related

- [API conventions](./conventions.md)
- [Connecting AI agents](./agents.md)
- [Security checklist](../self-hosting/security-checklist.md)
