---
title: "Package: @routly/auth"
description: "The single Better Auth client factory for web surfaces."
sidebar_position: 5
---

# Package: @routly/auth

## Purpose

One Better Auth client factory for every Routly web surface. The client used to be copy-pasted between the web app and the admin console, and the copies had drifted: each carried a comment describing a different symptom of the same auth-base bug. The next fix would land in one app and miss the other.

## Usage

Each app keeps a thin shim that passes its own build-time API URL through:

```ts
import { createRoutlyAuthClient } from '@routly/auth';

export const authClient = createRoutlyAuthClient(import.meta.env.VITE_API_URL);
```

Both `apps/frontend/src/lib/auth-client.ts` and `apps/admin/src/lib/auth-client.ts` are that shim and nothing else. An empty or missing value falls back to `'/api'`.

The factory appends `/auth` to the base itself rather than using `basePath`, because when `baseURL` already carries a path (here `/api`), better-auth treats that path as the base and does not append `basePath`. Requests would go to `/api/sign-in/email` instead of `/api/auth/sign-in/email`, which the backend rejects with 401.

`fetch` is looked up per call through `customFetchImpl` instead of being captured at creation, so the demo layer replacing `globalThis.fetch` after load is honoured instead of skipped.

## Exports

`src/index.ts` exports three names:

| Export | Role |
|---|---|
| `createRoutlyAuthClient(apiUrl)` | Builds the client from the app's API URL |
| `RoutlyAuthClient` | Return type of the factory |
| `SessionUser` | The session user, extended with `organizationId` and `isActive` via the `adminClient` and `inferAdditionalFields` plugins |

React 19 is a peer dependency; `better-auth` is the runtime dependency. The package is consumed as source (`main` points at `./src/index.ts`) and has no build step; its `test` script is covered by the apps that consume it.

## Source files

- `packages/auth/package.json`
- `packages/auth/src/index.ts`
- `packages/auth/src/authClient.ts`
- `apps/frontend/src/lib/auth-client.ts`
- `apps/admin/src/lib/auth-client.ts`

## Related

- [Authentication and access control](../architecture/auth-and-rbac.md)
