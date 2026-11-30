---
title: "The OpenAPI contract"
description: "How packages/sdk/openapi.json is generated, committed and checked, and what to run after changing a route."
sidebar_position: 5
---

# The OpenAPI contract

## Where it comes from

The Zod schemas on the routes are the single source. `@fastify/swagger` assembles them into the document, and `documentRequest` adds request bodies and queries. Nothing is hand-written, so the contract cannot describe a field the server does not have. Responses are declared per route with `responseSchemas` and verified at runtime, which is also what gives the generated SDK its types. The committed file at the repository root is `packages/sdk/openapi.json` (OpenAPI `3.0.3`, version `0.2.0`).

## Workflow

After changing a route, regenerate both artefacts and commit them:

```bash
pnpm contract
```

That runs `pnpm openapi` (rewrites `packages/sdk/openapi.json`) followed by `pnpm sdk:generate` (rewrites `packages/sdk/src/schema.ts` via `openapi-typescript`). The generator boots the app in test mode against nothing: Redis uses its in-memory stand-in and Prisma connects lazily, so no database or Redis is needed. `pnpm openapi --check` fails if the committed file drifted; `packages/sdk/src/schema.ts` is generated and must not be edited by hand.

## CI gates

CI regenerates the contract and fails on any difference in `packages/sdk/openapi.json` or `packages/sdk/src/schema.ts`. `pnpm boundaries` additionally runs `scripts/check-endpoints.mjs`, which reads every hand-written `/v1/...` path literal in the mobile, admin and mock trees and checks it exists in `packages/sdk/openapi.json`, so a typo fails before it can 404 at runtime. It also runs `scripts/check-openapi.mjs`, which makes the document usable by an agent: MCP generators and similar tools build one tool per operation from `operationId`, `summary` and the parameter descriptions. The check fails when an operation has no `operationId` or one derived from its path instead of named in the route, when an `operationId` is used twice, when an operation has no `summary`, when a path or query parameter has no `description`, or when an operation uses a tag the document does not declare. Name each operation in its route schema; `pnpm boundaries` lists the offenders (add `--all` to the script for the full list).

## Reading the document

`tags` group operations by area, and every tag an operation uses is declared with a description. `servers` lists direct and nginx-prefixed base URLs. Three security schemes are declared: `bearerAuth` (a session token, an OAuth access token or an API key), `apiKeyHeader` (`X-API-Key`) and `oauth2` (authorization code with PKCE, with the scopes `read`, `write`, `commands` and `admin`); any one authenticates a request, and public paths carry an empty `security`. The top-level description summarises authentication, scopes, errors, pagination, retries and limits.

Every operation has an `operationId` and a `summary`. Error responses (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`, as they plausibly apply to the operation) are added as RFC 7807 problem documents by a post-processing step, so a route does not repeat them; the body itself is described in [API conventions](./conventions.md). A route that returns a body declares its success shape, which is checked at runtime.

## Using it

Generate a client in another language from `packages/sdk/openapi.json` with any OpenAPI generator, or import the file into Postman or Insomnia. The TypeScript path is already done for you: see [The TypeScript SDK](./sdk.md).

## Source files

- `apps/backend/scripts/openapi.ts`
- `packages/sdk/openapi.json`
- `apps/backend/src/lib/openapi/request.ts`
- `apps/backend/src/lib/openapi/response.ts`
- `apps/backend/src/plugins.ts`
- `packages/sdk/package.json`
- `package.json`
- `scripts/check-endpoints.mjs`
- `scripts/check-openapi.mjs`
- `apps/backend/src/lib/openapi/document.ts`
- `apps/backend/src/lib/openapi/postprocess.ts`

## Related

- [The TypeScript SDK](./sdk.md)
- [Adding an endpoint](../development/adding-an-endpoint.md)
- [Package: @routly/sdk](../packages/sdk.md)
- [Connecting AI agents](./agents.md)
