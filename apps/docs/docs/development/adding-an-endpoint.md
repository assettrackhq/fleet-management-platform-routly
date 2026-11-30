---
title: "Adding an endpoint"
description: "The checklist for a new API route from schema to generated client."
sidebar_position: 9
---

# Adding an endpoint

Copy the shape of a complete module such as `apps/backend/src/routes/geofences/`: Zod schemas in `schemas.ts`, one file per operation, shared response definitions in `responses.ts`, routes composed in `index.ts`, and the queries in `services/geofences/`. The [route module convention](../architecture/backend.md#route-module-convention) says what goes where. Then follow the checklist in order.

## Checklist

1. Define Zod schemas for params, query and body. Reuse the pagination, search and id helpers from `apps/backend/src/schemas/common.ts`.
2. Declare the route with `requestSchemas()` from `lib/openapi/request.ts`, a `description` and `tags`, plus `response` and `config.responseSchemas` from `responseSchemas()` in `lib/openapi/response.ts`. The request fragments are documentation only; the handler's Zod stays the one validation.
3. Scope by organisation with `requireOrganizationId(request)` from `plugins/tenant.ts`. It throws 401 when the organisation is absent, because an `undefined` value dropped out of a Prisma `where` would match every tenant.
4. Add a role guard from the same plugin when the route is not open to every role.
5. If the route returns vehicle data, resolve the caller scope with `resolveVehicleScope()` from `lib/rbac/vehicleScope.ts` and honour its three cases: `all` applies no filter, `ids` filters to the set, `none` returns empty without querying.
6. Register the module in `apps/backend/src/routes.ts`.
7. Add tests under `apps/backend/src/test/integration/`: input validation, RBAC behaviour (see `rbac.test.ts`), and a response case (see `responseContracts.test.ts`).
8. Run `pnpm contract` and commit the regenerated `packages/sdk/openapi.json` and `packages/sdk/src/schema.ts`. This updates the typed `@routly/sdk` client shared by frontend and admin; build it with `pnpm --filter @routly/sdk build` for apps consuming its dist. Never hand-edit generated schemas or app transports.
9. Extend the `@routly/mocks` MSW handlers so the demo answers the new route, and use the generated SDK paths in frontend and admin. Mobile still has a separate client pending migration.
10. Add UI strings to the `i18n/` catalogues and document user-facing behaviour on this site.

## Errors

Throw from `utils/httpErrors.ts`: `badRequest`, `unauthorized`, `forbidden`, `notFound`, `conflict`, `serviceUnavailable`, `validationError`. They raise `AppError` with a status and code. Never return ad-hoc error bodies; on failure the client receives the coded error and acts on it.

## Pagination and dates

Paginate with `createPaginationSchema()` (default limit 50, capped by `COLLECTION_MAX_LIMIT`) and the `page`/`limit`/`search` conventions in `schemas/common.js`. Date, format and envelope conventions live on the [API conventions](../api/conventions.md) page; follow them instead of inventing new ones.

## CI gates this touches

The contract job fails when `packages/sdk/openapi.json` or the SDK types are stale. `pnpm boundaries` fails when a hand-written `/v1/...` literal in the mobile, admin or mocks trees matches no contract path. The `responseCheck` hook verifies what the route actually sent against the declared schemas, and the integration job runs the response contract tests.

## Source files

- `apps/backend/src/routes/geofences/`, `apps/backend/src/services/geofences/`
- `apps/backend/src/routes.ts`
- `apps/backend/src/lib/openapi/request.ts`
- `apps/backend/src/lib/openapi/response.ts`
- `apps/backend/src/plugins/tenant.ts`
- `apps/backend/src/lib/rbac/vehicleScope.ts`
- `apps/backend/src/utils/httpErrors.ts`
- `apps/backend/src/test/integration/`
- `scripts/check-endpoints.mjs`
- `package.json`

## Related

- [The OpenAPI contract](../api/contract.md)
- [API conventions](../api/conventions.md)
- [Backend](../architecture/backend.md)
