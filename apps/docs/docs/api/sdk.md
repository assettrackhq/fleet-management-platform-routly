---
title: "The TypeScript SDK"
description: "Install and use @routly/sdk: client creation, credentials, error handling and regeneration."
sidebar_position: 6
---

# The TypeScript SDK

`@routly/sdk` is a typed client built on `openapi-fetch`. Every path, parameter and response type comes from the server's own OpenAPI document, so a route that changed shape is a type error here rather than a surprise at runtime.

## Install

The package is private and not published to npm. Inside the workspace:

```jsonc
// package.json
{ "dependencies": { "@routly/sdk": "workspace:*" } }
```

## Create a client

```ts
import { createRoutlyClient } from '@routly/sdk';

const routly = createRoutlyClient({
  baseUrl: 'https://fleet.example.com/api',
  apiKey: process.env.ROUTLY_API_KEY,
});
```

`baseUrl` is `https://host/api` behind the bundled nginx, or `http://localhost:3001` against the backend directly. `apiKey` takes a string or a function called on every request, which suits a rotating token: `apiKey: () => vault.current('routly')`. An `Authorization` header set on an individual call is left alone. Extra `headers` are sent on every request, and `fetch` can be replaced with a mock or an instrumented one.

In a browser that already holds a session, leave `apiKey` out and pass the cookie through:

```ts
createRoutlyClient({
  baseUrl: '/api',
  fetch: (request) => fetch(new Request(request, { credentials: 'include' })),
});
```

## Calling endpoints

Calls are typed `GET` and friends with typed paths and queries:

```ts
import { createRoutlyClient, unwrap } from '@routly/sdk';

const { data, error } = await routly.GET('/v1/vehicles', {
  params: { query: { limit: 50 } },
});

if (error) console.error(error.detail);
else for (const vehicle of data.data) console.log(vehicle.plateNumber);
```

## Errors

Results are returned, not thrown: `{ data, error }` keeps the failure visible to the type system. Wrap a call in `unwrap` to throw a `RoutlyApiError` carrying the server's `status`, `errorCode` and `traceId`:

```ts
import { RoutlyApiError, unwrap } from '@routly/sdk';

try {
  const fleet = unwrap(await routly.GET('/v1/vehicles'));
} catch (error) {
  if (error instanceof RoutlyApiError && error.status === 429) await backOff();
  else throw error;
}
```

## Regenerating and licence

The spec and the SDK types are both generated and committed. After changing a route, run `pnpm contract` from the repository root, as described in [The OpenAPI contract](./contract.md). The SDK is Apache-2.0, while the platform itself is AGPL-3.0, so the client can link into proprietary code.

## Source files

- `packages/sdk/README.md`
- `packages/sdk/src/client.ts`
- `packages/sdk/src/errors.ts`
- `packages/sdk/package.json`

## Related

- [Package: @routly/sdk](../packages/sdk.md)
- [API authentication](./authentication.md)
- [The OpenAPI contract](./contract.md)
