import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import type { z } from 'zod';
import { config } from '../config/env.js';

type RouteResponseChecks = Record<number, z.ZodType>;

declare module 'fastify' {
  interface FastifyContextConfig {
    /**
     * Zod schemas checking what the route actually sent, keyed by status.
     * From `lib/openapi/response.ts` (`responseSchemas().check`); read by the
     * `onSend` hook below. Routes without one are skipped.
     */
    responseSchemas?: RouteResponseChecks;
  }
}

function routeChecks(request: FastifyRequest): RouteResponseChecks | undefined {
  return request.routeOptions?.config?.responseSchemas;
}

function checkEnabled(): boolean {
  if (!config.RESPONSE_CHECK) return false;
  return config.NODE_ENV !== 'production';
}

/**
 * Responses pass through untouched, and are checked against their schemas.
 *
 * Two halves with one purpose — a response schema must be documentation that
 * cannot lie:
 *
 * 1. The serializer is plain `JSON.stringify`. Fastify's default serializer
 *    (`fast-json-stringify` from the route's response schema) silently drops
 *    every field the schema does not list. Most of our schemas are deliberately
 *    loose — they enumerate what the frontend reads, not the whole Prisma row —
 *    so serializing through them would amputate real data on production. The
 *    schema stays a description; the bytes stay whatever the handler returned.
 *    (Payloads here are small paginated pages, so giving up `fast-json-stringify`
 *    costs little; file downloads bypass the serializer entirely.)
 *
 * 2. The `onSend` hook re-parses the outgoing JSON and validates it against
 *    the Zod schema the route registered in its `config` (`responseSchemas`,
 *    from `lib/openapi/response.ts`). Routes without one, non-JSON payloads
 *    (CSV/XLSX/PDF exports), and empty bodies (204) are skipped.
 *    - under test it throws, so the test run goes red;
 *    - in dev it logs a warning;
 *    - on production it is off — a wrong schema can mislead docs, never break
 *      a client.
 *
 * `NODE_ENV`/`RESPONSE_CHECK` are read per request, not at boot, so tests can
 * flip modes without rebuilding the app.
 */
async function responseCheckPlugin(fastify: FastifyInstance) {
  fastify.setSerializerCompiler(() => (data: unknown) => JSON.stringify(data));

  fastify.addHook('onSend', async (request: FastifyRequest, reply: FastifyReply, payload) => {
    if (!checkEnabled()) return payload;

    const schema = routeChecks(request)?.[reply.statusCode];
    if (!schema || typeof payload !== 'string') return payload;

    const contentType = reply.getHeader('content-type');
    if (typeof contentType === 'string' && !contentType.includes('application/json')) {
      return payload;
    }

    let json: unknown;
    try {
      json = JSON.parse(payload);
    } catch {
      return payload;
    }

    const parsed = schema.safeParse(json);
    if (parsed.success) return payload;

    const issues = parsed.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    const message =
      `Response schema mismatch: ${request.method} ${request.url} -> ${reply.statusCode} ` +
      `(${parsed.error.issues.length} issue(s)): ${issues}`;

    if (config.NODE_ENV === 'test') {
      throw new Error(message);
    }
    request.log.warn({ issues: parsed.error.issues }, message);
    return payload;
  });
}

export default fp(responseCheckPlugin);
