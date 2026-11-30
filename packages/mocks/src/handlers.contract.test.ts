import Ajv from 'ajv';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { server } from './node.js';

/**
 * What the demo server actually answers, against the contract.
 *
 * `contract.test.ts` pins the fixtures; this asks the handlers. A handler can
 * wrap a correct fixture in the wrong envelope, and a route with no handler of
 * its own falls through to the generic `{ data: [], pagination }` — either way
 * the demo screen renders blank and nothing failed. Every parameterless GET in
 * openapi.json is requested through MSW and its body validated against the
 * documented 200 schema.
 *
 * `pattern` and `format` are not checked: demo ids are readable on purpose
 * ("veh-01"), not cuids. Shape is what a screen needs.
 *
 * KNOWN_DRIFT is where the demo disagrees with the API today. The suite fails
 * on drift that is not listed AND on a listed route that no longer drifts, so
 * the list can only shrink.
 */
const KNOWN_DRIFT = new Set<string>([
  // Empty: every parameterless GET the demo answers now matches the contract.
  // Keep the set (and the failing-on-shrink assertion below) — the next drift
  // lands here with the route, not in a comment nobody reads.
]);

type Node = Record<string, unknown>;

/** OpenAPI 3.0 to the JSON Schema Ajv reads: `nullable`, boolean exclusive bounds. */
function toJsonSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(toJsonSchema);
  if (!node || typeof node !== 'object') return node;
  const out: Node = {};
  for (const [key, value] of Object.entries(node)) {
    if (key === 'pattern' || key === 'format') continue;
    out[key] = toJsonSchema(value);
  }
  if (out.nullable === true) {
    delete out.nullable;
    // A nullable enum needs null in both: OpenAPI 3.0 lists only the values.
    if (Array.isArray(out.enum) && !out.enum.includes(null)) out.enum = [...out.enum, null];
    if (typeof out.type === 'string') out.type = [out.type, 'null'];
    else if (!Array.isArray(out.enum)) return { anyOf: [out, { type: 'null' }] };
  }
  delete out.nullable;
  for (const [flag, bound] of [
    ['exclusiveMinimum', 'minimum'],
    ['exclusiveMaximum', 'maximum'],
  ] as const) {
    if (out[flag] === true) {
      out[flag] = out[bound];
      delete out[bound];
    } else if (out[flag] === false) {
      delete out[flag];
    }
  }
  return out;
}

// Through a computed specifier: the package has no Node typings, and the test
// only ever runs under Node.
const fs = (await import('node:' + 'fs')) as {
  readFileSync: (path: URL, encoding: 'utf8') => string;
};
const document = JSON.parse(
  fs.readFileSync(new URL('../../sdk/openapi.json', import.meta.url), 'utf8')
) as { paths: Record<string, Record<string, Node>> };

const ajv = new Ajv({ strict: false, validateFormats: false });
ajv.addSchema(toJsonSchema(document) as Node, 'api');

const pointer = (path: string) =>
  `api#/paths/${path.replace(/~/g, '~0').replace(/\//g, '~1')}/get/responses/200/content/application~1json/schema`;

/** A value for each required query parameter; the date ranges get a real one. */
function queryFor(operation: Node): string {
  const parameters = (operation.parameters ?? []) as {
    name: string;
    in: string;
    required?: boolean;
  }[];
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
  return parameters
    .filter((parameter) => parameter.in === 'query' && parameter.required)
    .map((parameter) => {
      const value =
        parameter.name === 'from'
          ? weekAgo.toISOString()
          : parameter.name === 'to'
            ? now.toISOString()
            : 'x';
      return `${parameter.name}=${encodeURIComponent(value)}`;
    })
    .join('&');
}

const routes = Object.entries(document.paths).flatMap(([path, operations]) => {
  const get = operations.get as Node | undefined;
  const documented = (get?.responses as Node | undefined)?.['200'] as Node | undefined;
  const json = (documented?.content as Node | undefined)?.['application/json'];
  return get && json && path.startsWith('/v1/') && !path.includes('{') ? [{ path, get }] : [];
});

beforeAll(() => server.listen());
afterAll(() => server.close());

describe('the demo server answers in the contract’s shapes', () => {
  it.each(routes)('GET $path', async ({ path, get }) => {
    const query = queryFor(get);
    const response = await fetch(`http://demo.test/api${path}${query ? `?${query}` : ''}`);
    // File downloads answer bytes, not JSON: a schema cannot say anything
    // about them beyond "200 with a body", so that is what is asserted.
    if (response.headers.get('content-type')?.includes('json') === false) {
      const blob = await response.blob();
      const matches = response.ok && blob.size > 0;
      if (KNOWN_DRIFT.has(path)) {
        expect(matches, `${path} now matches the contract: take it off KNOWN_DRIFT`).toBe(false);
      } else {
        expect(matches, `${path}: empty or failed download`).toBe(true);
      }
      return;
    }
    const body = (await response.json()) as unknown;
    const validate = ajv.getSchema(pointer(path));
    const matches = response.ok && !!validate?.(body);

    if (KNOWN_DRIFT.has(path)) {
      expect(matches, `${path} now matches the contract: take it off KNOWN_DRIFT`).toBe(false);
    } else {
      expect(matches, `${path}: ${JSON.stringify(validate?.errors?.slice(0, 2))}`).toBe(true);
    }
  });
});
