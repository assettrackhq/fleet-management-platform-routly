/**
 * The error body every failing request answers with: RFC 7807 problem details,
 * as `plugins/errorHandler.ts` builds them (and `plugins/rateLimit.ts` for a 429).
 * Documentation only; nothing here runs on a request.
 */

const PROBLEM_SCHEMA_REF = '#/components/schemas/Problem';

export const problemSchemas = {
  ProblemFieldError: {
    type: 'object',
    description: 'One rejected field in a validation failure.',
    properties: {
      field: { type: 'string', description: 'Dotted path of the field, e.g. `items.0.name`.' },
      message: { type: 'string', description: 'What is wrong with the value.' },
      code: { type: 'string', description: 'Machine-readable validation code, e.g. `too_small`.' },
    },
    required: ['field', 'message'],
  },
  Problem: {
    type: 'object',
    description: 'RFC 7807 problem details, the JSON body of every 4xx and 5xx response.',
    properties: {
      type: { type: 'string', description: 'URI identifying the problem type.' },
      title: { type: 'string', description: 'Short, human-readable summary of the status.' },
      status: { type: 'integer', description: 'HTTP status code, repeated in the body.' },
      detail: { type: 'string', description: 'Explanation specific to this occurrence.' },
      instance: { type: 'string', description: 'The request URL that failed.' },
      traceId: { type: 'string', description: 'Request id; quote it when reporting a problem.' },
      errorCode: {
        type: 'string',
        description:
          'Stable machine-readable code, e.g. VALIDATION_ERROR, UNAUTHORIZED, FORBIDDEN, NOT_FOUND, ALREADY_EXISTS, RATE_LIMIT_EXCEEDED.',
      },
      errors: {
        type: 'array',
        description: 'Per-field details, present on validation failures.',
        items: { $ref: '#/components/schemas/ProblemFieldError' },
      },
      retryAfter: {
        type: 'integer',
        description: 'Seconds to wait before retrying. Present on 429 only.',
      },
    },
    required: ['type', 'title', 'status'],
  },
};

const DESCRIPTIONS: Record<string, string> = {
  '400': 'Bad request: the body, query or path parameters failed validation. See `errors`.',
  '401': 'Unauthorized: credentials are missing, invalid or expired.',
  '403': 'Forbidden: the role or API-key scope behind the credential does not allow this.',
  '404': 'Not found: the resource does not exist or belongs to another organization.',
  '409':
    'Conflict: the resource already exists or is in a state that forbids this change, or a request with the same Idempotency-Key is still in flight.',
  '422': 'Unprocessable: this Idempotency-Key was already used with a different request body.',
  '429': 'Too many requests: rate limit exceeded. Wait `Retry-After` seconds.',
  '500': 'Internal server error: unexpected failure. Quote `traceId` when reporting it.',
  '503': 'Service unavailable: something this request depends on is down. Retry shortly.',
};

const RATE_LIMIT_HEADERS = {
  'Retry-After': {
    description: 'Seconds to wait before the next request.',
    schema: { type: 'integer' },
  },
  'X-RateLimit-Limit': {
    description: 'Requests allowed in the current window.',
    schema: { type: 'integer' },
  },
  'X-RateLimit-Remaining': {
    description: 'Requests left in the current window.',
    schema: { type: 'integer' },
  },
  'X-RateLimit-Reset': {
    description: 'Seconds until the window resets.',
    schema: { type: 'integer' },
  },
};

export interface ErrorTraits {
  method: string;
  /** Whether the path has `{param}` segments. */
  hasPathParam: boolean;
  /** Whether the route needs a credential. */
  authenticated: boolean;
  hasInput: boolean;
}

/** The error statuses an operation can plausibly return. */
export function errorStatuses({ method, hasPathParam, authenticated, hasInput }: ErrorTraits) {
  const statuses: string[] = [];
  if (hasInput || method !== 'get') statuses.push('400');
  if (authenticated) statuses.push('401', '403');
  if (hasPathParam) statuses.push('404');
  if (method === 'post' || method === 'put' || method === 'patch') statuses.push('409');
  if (method === 'post' || method === 'patch') statuses.push('422');
  statuses.push('429', '500');
  return statuses;
}

export function problemResponse(status: string): Record<string, unknown> {
  const schema = { $ref: PROBLEM_SCHEMA_REF };
  return {
    description: DESCRIPTIONS[status] ?? 'Error',
    ...(status === '429' && { headers: RATE_LIMIT_HEADERS }),
    content: {
      'application/problem+json': { schema },
      'application/json': { schema },
    },
  };
}

/**
 * `problemResponse` for a route's own `response` map, with a description of
 * its own. Swagger reads a header there as a JSON schema and wraps it in
 * `schema` itself, so the rate-limit headers go in as bare schemas — passed
 * as they are for the document, they came out wrapped twice.
 */
export function routeProblemResponse(status: string, description?: string) {
  const { headers: _documentHeaders, ...response } = problemResponse(status);
  const headers = Object.fromEntries(
    Object.entries(RATE_LIMIT_HEADERS).map(([name, header]) => [
      name,
      { ...header.schema, description: header.description },
    ])
  );
  return {
    ...response,
    ...(description && { description }),
    ...(status === '429' && { headers }),
  };
}
