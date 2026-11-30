import type { FastifySchema } from 'fastify';
import { z } from 'zod';

/**
 * Request schemas for the API document, from the Zod schemas handlers parse.
 *
 * Hand-written `body:`/`querystring:` fragments described the wire with
 * `{ type: 'object' }` and no properties — enough for docs to list the route,
 * but `openapi-typescript` turns a property-less body into `requestBody?:
 * never`, so the SDK could not type a single write. These helpers derive the
 * description from the same Zod schema the handler parses:
 *
 * ```ts
 * fastify.post('/v1/things', {
 *   schema: { ...requestSchemas({ body: createThingSchema }) },
 * }, handler);
 * ```
 *
 * Documentation only. The fragments go under keys Fastify does not compile,
 * and the swagger `transform` below moves them to `body`/`querystring` in the
 * document. Put on `schema.body` they would also be validated by Ajv, ahead
 * of the handler's Zod, with Fastify's defaults: type coercion (`{"name":123}`
 * stored as "123"), defaults written into the request, `ajv-formats` (a
 * date-only `licenseExpiry` refused as not date-time), and `"1"` no longer a
 * boolean. The handler's Zod stays the one validation.
 *
 * `required` lists only keys the server rejects when absent. A key with a
 * default (or wrapped in `.optional()`) is omittable even though plain
 * `z.toJSONSchema` would mark it required — `page` with `.default(1)` needs
 * no key on the wire. Nullable alone does not omit: `z.string().nullable()`
 * still requires the key, holding `null`.
 */
/** Where the fragments wait for the docs transform; Fastify ignores both. */
const DOCS_BODY = 'x-docs-body';
const DOCS_QUERY = 'x-docs-querystring';
const DOCS_PARAMS = 'x-docs-params';

export type RequestSchemas = FastifySchema & {
  [DOCS_BODY]?: unknown;
  [DOCS_QUERY]?: unknown;
  [DOCS_PARAMS]?: unknown;
};

type ZodDef = { type: string; innerType?: z.ZodType; defaultValue?: unknown };

function defOf(schema: z.ZodType): ZodDef | undefined {
  const def = (schema as { _zod?: { def?: ZodDef } })._zod?.def;
  return def && typeof def.type === 'string' ? def : undefined;
}

function isOmittable(schema: z.ZodType): boolean {
  let current: z.ZodType | undefined = schema;
  while (current) {
    const def = defOf(current);
    if (!def) return false;
    if (
      def.type === 'optional' ||
      def.type === 'default' ||
      def.type === 'prefault' ||
      def.type === 'catch'
    ) {
      return true;
    }
    if (def.type !== 'nullable' && def.type !== 'readonly') return false;
    current = def.innerType;
  }
  return false;
}

/**
 * A `default` on a date-time string is dropped: it comes from a function
 * default (`default(() => new Date())`) evaluated at generation time, so it
 * would stamp the moment of generation into the contract and `openapi
 * --check` could never pass twice. The document says so in words instead.
 */
function sanitizeRequestJson(node: unknown): void {
  if (Array.isArray(node)) {
    for (const item of node) sanitizeRequestJson(item);
    return;
  }
  if (node && typeof node === 'object') {
    const record = node as Record<string, unknown>;
    if (record.format === 'date-time' && 'default' in record) {
      delete record.default;
      record.description ??= 'Defaults to the time of the request.';
    }
    for (const value of Object.values(record)) sanitizeRequestJson(value);
  }
}

function toRequestJson(schema: z.ZodType): unknown {
  const json = z.toJSONSchema(schema, {
    target: 'openapi-3.0',
    io: 'input',
    // Dates travel as strings — JSON has no Date, and `z.coerce.date()`
    // accepts one on the way in. Without this the conversion throws
    // "Date cannot be represented in JSON Schema" and the app cannot boot.
    unrepresentable: ({ zodSchema }) => {
      const type = (zodSchema as { _zod: { def: { type?: string } } })._zod.def.type;
      if (type === 'date') return { type: 'string', format: 'date-time' };
      return 'throw';
    },
  }) as {
    required?: string[];
  } & Record<string, unknown>;
  sanitizeRequestJson(json);
  // Keep `required` honest (see above). Only plain objects carry one.
  if (
    schema._zod.def.type === 'object' &&
    Array.isArray(json.required) &&
    'shape' in schema._zod.def
  ) {
    const shape = (schema._zod.def as { shape: Record<string, z.ZodType> }).shape;
    const required = (json.required as string[]).filter((key) => !isOmittable(shape[key]));
    if (required.length === 0) {
      delete json.required;
    } else {
      json.required = required;
    }
  }
  return json;
}

function requestBody(schema: z.ZodType): RequestSchemas {
  return { [DOCS_BODY]: toRequestJson(schema) };
}

function requestQuery(schema: z.ZodType): RequestSchemas {
  return { [DOCS_QUERY]: toRequestJson(schema) };
}

function requestParams(schema: z.ZodType): RequestSchemas {
  return { [DOCS_PARAMS]: toRequestJson(schema) };
}

/**
 * `.describe()` on a Zod field becomes the `description` of the body property,
 * query parameter or path parameter in the document. Declare `params` too:
 * without it the document lists each `:param` as a bare, undescribed string.
 */
export function requestSchemas(schemas: {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
}): RequestSchemas {
  return {
    ...(schemas.body ? requestBody(schemas.body) : {}),
    ...(schemas.query ? requestQuery(schemas.query) : {}),
    ...(schemas.params ? requestParams(schemas.params) : {}),
  };
}

/**
 * The swagger `transform`: the fragments become the documented body and
 * query. Where a route also declares a JSON schema of its own (kept where it
 * validated before the fragments existed), the document still describes the
 * Zod the handler parses; the declared one goes on validating at runtime.
 */
export function documentRequest({ schema, url }: { schema: FastifySchema; url: string }): {
  schema: FastifySchema;
  url: string;
} {
  const {
    [DOCS_BODY]: body,
    [DOCS_QUERY]: querystring,
    [DOCS_PARAMS]: params,
    ...rest
  } = (schema ?? {}) as FastifySchema & RequestSchemas;
  if (body === undefined && querystring === undefined && params === undefined) {
    return { schema, url };
  }
  return {
    url,
    schema: {
      ...rest,
      ...(body !== undefined && { body }),
      ...(querystring !== undefined && { querystring }),
      ...(params !== undefined && { params }),
    },
  };
}
