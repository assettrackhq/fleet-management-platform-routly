# @routly/sdk

A typed client for the [Routly](https://github.com/assettrackhq/fleet-management-platform-routly)
fleet management API. Every path, parameter and response type comes from the
server's own OpenAPI document, which the backend generates from the Zod schemas
on its routes — so this cannot describe a field the server does not have, and a
route that changes shape is a type error here rather than a surprise in
production.

Apache-2.0, while the platform itself is AGPL-3.0. A client library has to be
safe to link into whatever you already run, and a copyleft SDK is not.

## Install

Not published to npm yet. Inside this workspace:

```jsonc
// package.json
{ "dependencies": { "@routly/sdk": "workspace:*" } }
```

## Use

```ts
import { createRoutlyClient, unwrap } from '@routly/sdk';

const routly = createRoutlyClient({
  baseUrl: 'https://fleet.example.com/api',
  apiKey: process.env.ROUTLY_API_KEY,
});

const { data, error } = await routly.GET('/v1/vehicles', {
  params: { query: { limit: 50 } },
});

if (error) console.error(error.detail);
else for (const vehicle of data.data) console.log(vehicle.plateNumber);
```

Errors are returned rather than thrown — the failure is then a value the type
system can see, and neither branch can be forgotten. If you would rather have an
exception, `unwrap` throws a `RoutlyApiError` carrying the server's `status`,
its `errorCode` and the `traceId` that matches its log line:

```ts
import { RoutlyApiError, unwrap } from '@routly/sdk';

try {
  const fleet = unwrap(await routly.GET('/v1/vehicles'));
} catch (error) {
  if (error instanceof RoutlyApiError && error.status === 429) await backOff();
  else throw error;
}
```

### Credentials

`apiKey` takes a string or a function, called on every request — which is what
you want for a rotating token:

```ts
createRoutlyClient({ baseUrl, apiKey: () => vault.current('routly') });
```

Create a key under **Setup → API keys**. It acts as the person who created it,
at the role it was given, so scope it to what it has to do. An `Authorization`
header you set yourself on a call is left alone.

### Talking to a browser session instead

In a browser that already has a Routly session, leave `apiKey` out and pass the
cookie through:

```ts
createRoutlyClient({
  baseUrl: '/api',
  getToken: () => session.getAccessToken(), // sync or async; optional for cookie-only auth
  credentials: 'include',
});
```

### Transport and errors

`timeoutMs` defaults to 30 seconds and composes with the caller's abort signal.
Pass `routly.slowFetch` as a typed call's `fetch` for the five-minute timeout
(configurable via `slowRequestTimeoutMs`). Raw calls use `routly.authFetch`, with
an optional per-call `timeoutMs` in its init.

`shouldAuthenticate` can exclude health checks. `beforeRequest` can await setup
or add headers. Token lookup failures propagate unless `onTokenError` handles
them. `onUnauthorized` and `onResponse` allow session handling without automatic
retries; callbacks must leave the response body readable. `onSlowRequest` fires
once if fetching headers takes longer than `slowRequestThresholdMs` (default
five seconds), and is cancelled when the fetch completes or fails.

For the apps' throwing convention, use
`routly.requestData(routly.GET(...))`, `routly.requestEmpty(...)`, or
`routly.downloadBlob(...)`. These use `routly.toApiError` to preserve problem
detail, status, error code and trace ID as a `RoutlyApiError extends Error`.
Non-JSON errors use trimmed text (up to 300 characters), then status text/code;
`errorBody: 'status'` preserves the frontend's status-only fallback.
`onApiError` observes mapping, for example to log failures.

## Regenerating

The spec and this package's types are both generated and both committed. CI
regenerates them and fails on a difference, so they cannot drift from the
server.

```bash
pnpm contract      # openapi.json, then packages/sdk/src/schema.ts from it
```

`src/schema.ts` is generated. Edits to it are overwritten and are not linted.
