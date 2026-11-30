---
title: "API overview"
description: "What the HTTP API offers, where it is served and how to explore it."
sidebar_position: 1
---

# API overview

Every screen in the web, admin and mobile apps talks to the same HTTP API. It covers vehicles and groups, live fleet state, trips, events and alerts, geofences, fuel, eco-driving, reports, maintenance, notifications, users and organisation administration. See [Endpoint groups](./endpoint-groups.md) for the full index.

## Base URLs

| Environment | Base URL | Notes |
|---|---|---|
| Local backend | `http://localhost:3001` | Direct, no prefix |
| Docker and production | `https://host/api` | Nginx strips `/api` before proxying |

All product routes live under `/v1`. Three groups sit outside it: telemetry intake under `/webhook`, sign-in under `/auth`, and operations under `/health`. `GET /v1` returns the API name, version and docs path.

## Interactive docs

Swagger UI is served at `/docs` and the raw document at `/docs/json`. Both are always on outside production. In production they are off unless `ENABLE_API_DOCS=true`. The same document is committed at the repository root as `packages/sdk/openapi.json`, so consumers can read it without running the server.

## First request

Create a key under Setup → API keys (a new key can only read until you give it more scopes), then call the API with it:

```bash
curl -H "x-api-key: rk_your_api_key" http://localhost:3001/v1/vehicles?limit=5
```

The same call through the SDK:

```ts
import { createRoutlyClient } from '@routly/sdk';

const routly = createRoutlyClient({
  baseUrl: 'http://localhost:3001',
  apiKey: process.env.ROUTLY_API_KEY,
});

const { data, error } = await routly.GET('/v1/vehicles', {
  params: { query: { limit: 5 } },
});
```

A missing or invalid credential returns `401` with error code `UNAUTHORIZED`. See [API authentication](./authentication.md).

## Versioning and stability

The contract version is `0.2.0` and every product route carries the `/v1` prefix. The specification and the SDK types are generated from the route schemas and committed, and CI fails when they drift. Regenerate both with `pnpm contract` after changing a route, as described in [The OpenAPI contract](./contract.md).

## Where to go next

Start with [API authentication](./authentication.md) for credentials, then [API conventions](./conventions.md) for errors, pagination and partial updates, and [Rate limits](./rate-limits.md) for request budgets. Use [The TypeScript SDK](./sdk.md) from a script or service, [Connecting AI agents](./agents.md) for OAuth, scopes, retries and background jobs, and [Ingest webhooks](./ingest-webhooks.md) to push telemetry from a gateway.

## Source files

- `packages/sdk/openapi.json`
- `apps/backend/src/plugins.ts`
- `apps/backend/src/routes.ts`
- `apps/backend/src/app.ts`
- `packages/sdk/README.md`

## Related

- [API authentication](./authentication.md)
- [API conventions](./conventions.md)
- [The OpenAPI contract](./contract.md)
- [The TypeScript SDK](./sdk.md)
- [Endpoint groups](./endpoint-groups.md)
- [Connecting AI agents](./agents.md)
