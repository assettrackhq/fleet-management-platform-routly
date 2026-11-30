import type { SwaggerTransformObject } from '@fastify/swagger';
import { DEFAULT_EXCLUDED_PATHS, isExcludedPath } from '../authExclusions.js';
import { errorStatuses, problemResponse } from './problem.js';

/**
 * The swagger `transformObject`: what every operation gets without each route
 * repeating it. Documentation only.
 *
 * - problem+json responses for the error statuses the route did not declare;
 * - `security: []` on the paths that run without a session;
 * - an `operationId` where the route declared none. The fallback is derived
 *   from method and path and carries `x-operation-id-generated`, which
 *   `scripts/check-openapi.mjs` rejects: name the operation in the route.
 */

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch'];

interface Operation {
  operationId?: string;
  security?: unknown[];
  parameters?: unknown[];
  requestBody?: unknown;
  responses?: Record<string, { description?: string }>;
  [key: string]: unknown;
}

const SUCCESS_DESCRIPTIONS: Record<string, string> = {
  '200': 'Success.',
  '201': 'Created.',
  '202': 'Accepted: processing continues in the background.',
  '204': 'Success, no content.',
};

function pascal(word: string): string {
  return word ? word[0].toUpperCase() + word.slice(1) : '';
}

/** `get /v1/admin/webhooks/{id}` -> `getAdminWebhooksById`. */
export function fallbackOperationId(method: string, path: string): string {
  const words = path
    .replace(/^\/v1(?=\/|$)/, '')
    .split('/')
    .filter(Boolean)
    .flatMap((segment) => {
      if (segment === '{*}') return ['Wildcard'];
      const param = segment.match(/^\{(.+)\}$/);
      const parts = (param ? param[1] : segment).split(/[^A-Za-z0-9]+/).filter(Boolean);
      return param ? ['By', ...parts] : parts;
    });
  return method + words.map(pascal).join('');
}

function documentOperation(path: string, method: string, operation: Operation): void {
  const authenticated = !isExcludedPath(path, DEFAULT_EXCLUDED_PATHS);
  if (!authenticated) operation.security = [];

  if (!operation.operationId) {
    operation.operationId = fallbackOperationId(method, path);
    operation['x-operation-id-generated'] = true;
  }

  operation.responses ??= {};
  const responses = operation.responses;
  for (const [status, response] of Object.entries(responses)) {
    if (response.description === 'Default Response') {
      response.description = SUCCESS_DESCRIPTIONS[status] ?? 'Response.';
    }
  }
  const statuses = errorStatuses({
    method,
    authenticated,
    hasPathParam: path.includes('{'),
    hasInput: Boolean(operation.parameters?.length || operation.requestBody),
  });
  for (const status of statuses) {
    responses[status] ??= problemResponse(status) as { description?: string };
  }
}

type Paths = Record<string, Record<string, unknown>>;

export const documentOperations: SwaggerTransformObject = (documentObject) => {
  // Swagger passes `{ swaggerObject }` or `{ openapiObject }`; this API is OpenAPI 3.
  if (!('openapiObject' in documentObject)) return documentObject.swaggerObject;
  const spec = documentObject.openapiObject;
  for (const [path, item] of Object.entries((spec.paths ?? {}) as Paths)) {
    for (const method of METHODS) {
      const operation = item[method];
      if (operation && typeof operation === 'object') {
        documentOperation(path, method, operation as Operation);
      }
    }
  }
  return spec;
};
