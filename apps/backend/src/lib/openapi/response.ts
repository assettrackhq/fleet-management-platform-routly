import { z } from 'zod';

/**
 * Response schemas for Fastify routes, from a single Zod source.
 *
 * Every route declares its request shape twice already: once as hand-written
 * JSON Schema in the route options (what `@fastify/swagger` turns into
 * `openapi.json`) and once as a Zod schema parsed in the handler (what actually
 * validates). Responses had neither — 206 of 210 operations document no
 * response at all, so the generated SDK can only type them as `unknown`.
 *
 * This helper closes that gap from one definition:
 *
 * ```ts
 * const listResponses = responseSchemas({ 200: VehicleListResponse });
 *
 * fastify.get('/v1/vehicles', {
 *   schema: { ...requestSchema, response: listResponses.response },
 *   config: { responseSchemas: listResponses.check },
 * }, handler);
 * ```
 *
 * - `response` is plain JSON Schema for the route options. It becomes API
 *   documentation and SDK types, and — because the app serializes responses
 *   with `JSON.stringify` (see `plugins/responseCheck.ts`) — nothing else.
 * - `check` is the original Zod schemas, read by the `onSend` hook in
 *   `plugins/responseCheck.ts`, which verifies what the route actually sent.
 *   A schema can never silently drift from the handler again.
 *
 * Conventions for the schemas themselves:
 *
 * - Loose objects (`z.looseObject`), never strict: the schema lists the fields
 *   the frontend reads, and anything else passes through unchecked. A strict
 *   schema would turn every new Prisma column into a failing test.
 * - Dates as ISO strings (`z.string()`), never `z.date()`: the check runs on
 *   the serialized JSON the client receives, where Dates are already strings —
 *   and `z.toJSONSchema` throws on `z.date()` outright.
 * - Querystring arrays stay `type: 'string'`: the frontend sends comma-joined
 *   lists (`vehicleIds.join(',')`), so an `array` schema would describe a
 *   wire format nobody uses and mislead the SDK serializer.
 */
export interface ResponseSchemas {
  /** Fragment for `schema: { response }` in the route options. */
  response: Record<string, unknown>;
  /** Zod schemas for the runtime check, keyed by status. Into route `config`. */
  check: Record<number, z.ZodType>;
}

/**
 * Derive docs + runtime check from Zod schemas, keyed by status.
 *
 * `docsOverrides` replaces the generated JSON Schema for a status when Zod
 * cannot express the documentation shape — currently only recursive schemas:
 * `z.toJSONSchema` emits a dangling `$ref` for `z.lazy` cycles, which breaks
 * `openapi-typescript`. The override points at a shared component registered
 * with `fastify.addSchema` (see `routes/groups` for the pattern); the runtime
 * check still uses the full recursive Zod schema.
 */
export function responseSchemas(
  defs: Record<number, z.ZodType>,
  docsOverrides?: Record<number, unknown>
): ResponseSchemas {
  const response: Record<string, unknown> = {};
  for (const [status, schema] of Object.entries(defs)) {
    response[status] =
      docsOverrides?.[Number(status)] ??
      z.toJSONSchema(schema, { target: 'openapi-3.0', io: 'output' });
  }
  return { response, check: defs };
}

/** `{ page, limit, total, totalPages }`, as every paginated list answers. */
const paginationSchema = z.looseObject({
  page: z.number(),
  limit: z.number(),
  total: z.number(),
  totalPages: z.number(),
});

/** `{ data: T[] }`, the shape of every unpaginated list. */
export function listResponse<T extends z.ZodType>(item: T) {
  return z.looseObject({ data: z.array(item) });
}

/** `{ data: T[], pagination }`, the shape of every paginated list. */
export function paginatedResponse<T extends z.ZodType>(item: T) {
  return z.looseObject({ data: z.array(item), pagination: paginationSchema });
}

/** `{ data: T[], nextCursor }`, a keyset-paginated list: `nextCursor` is null on the last page. */
export function cursorResponse<T extends z.ZodType>(item: T) {
  return z.looseObject({
    data: z.array(item),
    nextCursor: z.string().nullable().describe('Opaque cursor of the next page, or null.'),
  });
}

/**
 * An ISO-8601 date-time as it arrives in JSON.
 *
 * Prisma `DateTime` fields serialize to ISO strings on the wire, so response
 * schemas describe them as strings. (`z.date()` would also break
 * `z.toJSONSchema`, which refuses to represent Dates.)
 */
export function isoDateTime() {
  return z.string().describe('ISO-8601 date-time');
}

/**
 * An ISO-8601 calendar day (`YYYY-MM-DD`), as date-only fields arrive.
 */
export function isoDate() {
  return z.string().describe('ISO-8601 date (YYYY-MM-DD)');
}
