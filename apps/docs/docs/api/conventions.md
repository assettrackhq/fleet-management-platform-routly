---
title: "API conventions"
description: "Error format, pagination and filtering, ids, dates, partial updates and response headers."
sidebar_position: 3
---

# API conventions

## Errors

Every failure is an RFC 7807 problem document. Branch on the stable `errorCode`, not on `detail`:

```json
{
  "type": "https://httpstatuses.com/400",
  "title": "Validation Error",
  "status": 400,
  "detail": "Request validation failed",
  "instance": "/v1/vehicles",
  "traceId": "req-abc123",
  "errorCode": "VALIDATION_ERROR",
  "errors": [{ "field": "name", "message": "Required", "code": "invalid_type" }]
}
```

| `errorCode` | When it appears |
|---|---|
| `VALIDATION_ERROR` | Request body, query or params failed validation (`400`), with per-field `errors` |
| `INVALID_INPUT` | Bad reference or other client error (`400`) |
| `UNAUTHORIZED` | Missing or invalid credential (`401`) |
| `FORBIDDEN` | Authenticated but not allowed (`403`) |
| `TOKEN_EXPIRED` | Expired token |
| `NOT_FOUND` | Unknown record or unknown route (`404`) |
| `ALREADY_EXISTS` | Unique constraint violation (`409`) |
| `CONFLICT` | Conflicting state (`409`) |
| `RATE_LIMIT_EXCEEDED` | Over a rate limit (`429`), with `retryAfter` seconds |
| `INTERNAL_ERROR` | Unexpected failure (`500`) |
| `SERVICE_UNAVAILABLE` | Dependency down (`503`) |

Unknown routes return `404` with `detail` naming the method and path, for example ``Route GET /v1/nope not found``.

## Tracing a request

Every response carries an `x-request-id` header. The same value appears as `traceId` in error bodies and in the server logs. Send your own `x-request-id` to correlate, or quote the returned one when reporting a failure.

## Pagination and sorting

List routes take `page` (default `1`) and `limit` (default `20`, maximum `100`). Collection routes that must return everything, such as `GET /v1/vehicles`, allow up to `1000` per page. Paginated lists answer with `{ "data": [], "pagination": { "page", "limit", "total", "totalPages" } }`; unpaginated lists answer with `{ "data": [] }` only. A `limit` above the maximum fails validation with `VALIDATION_ERROR`.

## Filtering and date ranges

Date filters use ISO 8601 strings in `from` and `to`. Report and analytics ranges may span at most `90` days (`MAX_DATE_RANGE_DAYS`); longer ranges fail validation. Vehicle filters (`vehicleId`, `vehicleIds` as a comma-joined string) are narrowed to the caller's grants, so an ungranted id behaves as if it did not exist.

## Identifiers and units

Records use cuid strings matching ``^[cC][0-9a-z]{6,}$``; path parameters named `{id}` take the cuid. Trackers are addressed by their provider `ident`, a separate field on the vehicle. Timestamps are UTC ISO 8601 strings. Distances are metres or kilometres per endpoint, speed is km/h and fuel is litres; each route schema states its own unit.

## Partial updates

`PATCH` bodies are built with `patchOf`: every field is optional and no default is applied. A field you omit is left unchanged. A field that accepts `null` is cleared by sending an explicit `null`. This differs from create schemas, where absent fields take their defaults.

## Compression and caching

Responses larger than 1 KiB are compressed with `br`, `gzip` or `deflate`. List endpoints send no validator headers, so poll with the query parameters you need rather than relying on conditional requests.

## Source files

- `apps/backend/src/plugins/errorHandler.ts`
- `apps/backend/src/utils/httpErrors.ts`
- `apps/backend/src/app.ts`
- `apps/backend/src/schemas/common.ts`
- `apps/backend/src/lib/openapi/response.ts`
- `apps/backend/src/plugins/requestLogger.ts`
- `packages/shared/src/types/query.ts`
- `packages/shared/src/types/patch.ts`
- `packages/shared/src/limits.ts`
- `packages/sdk/src/errors.ts`

## Related

- [Rate limits](./rate-limits.md)
- [The OpenAPI contract](./contract.md)
- [Package: @routly/shared](../packages/shared.md)
