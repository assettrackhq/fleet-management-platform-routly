import { fromNodeHeaders } from 'better-auth/node';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { auth } from '../lib/auth.js';
import { oauthConfig } from '../lib/oauth/config.js';
import { auditAuthResponse } from './betterAuth.audit.js';
import { completeFollowUp, followUpFor, isClientManagementPath } from './betterAuth.oauth.js';

/**
 * The path Better Auth routes on, which is the path of its base URL: `/auth`,
 * or `/api/auth` when PUBLIC_URL makes the base URL the public one (see
 * lib/auth.ts). A request arriving at `/auth/*` is handed over under it.
 */
const AUTH_ROUTER_PREFIX = oauthConfig ? new URL(oauthConfig.issuer).pathname : '/auth';

/** What OAuth clients post to `/oauth2/token` and `/oauth2/revoke` (RFC 6749 §4.1.3). */
const FORM = 'application/x-www-form-urlencoded';

/**
 * Mounts the Better Auth request handler at `/auth/*`.
 *
 * Public requests reach Better Auth at `/api/auth/*`; nginx/Vite strip the
 * `/api` prefix, so the backend receives `/auth/*` (matching auth basePath).
 * This route is in the auth plugin's excludePaths so it runs unauthenticated.
 */
async function betterAuthPlugin(fastify: FastifyInstance): Promise<void> {
  // Fastify answers a form body with 415 unless something parses it. Kept as
  // the raw string and passed to Better Auth untouched. Instance-wide (this is
  // an fp plugin); any other route still rejects it in its own validation.
  fastify.addContentTypeParser(FORM, { parseAs: 'string' }, (_req, body, done) => done(null, body));

  // One route per method rather than `method: ['GET', 'POST']`: the API document
  // needs a distinct operationId for each operation.
  const operationIds = { GET: 'authGetRequest', POST: 'authPostRequest' } as const;
  for (const method of ['GET', 'POST'] as const) {
    fastify.route({
      method,
      url: '/auth/*',
      schema: {
        operationId: operationIds[method],
        summary: method === 'GET' ? 'Better Auth GET endpoints' : 'Better Auth POST endpoints',
        description:
          'Catch-all mount of the Better Auth session service (sign-in, sign-out, get-session, password reset, OAuth callbacks) under /auth/*, public at /api/auth/*. Also hosts the OAuth 2.1 authorization server under /auth/oauth2/* (discovered via /.well-known/oauth-authorization-server). Not a data endpoint: agents authenticate with an API key or an OAuth access token and only use the OAuth endpoints here. Runs without a session; request and response shapes are defined by Better Auth.',
        tags: ['auth'],
        params: {
          type: 'object',
          properties: {
            '*': {
              type: 'string',
              description:
                'Better Auth endpoint path below /auth, e.g. sign-in/email or oauth2/token.',
            },
          },
        },
      },
      async handler(request: FastifyRequest, reply: FastifyReply) {
        const below = request.url.slice('/auth'.length);
        const route = below.split('?')[0];
        if (isClientManagementPath(route)) {
          return reply.status(404).send({ error: 'Not found' });
        }

        try {
          const followUp = await followUpFor(request, route);
          const path = AUTH_ROUTER_PREFIX + below;
          const url = new URL(path, `http://${request.headers.host}`);
          const body = request.body;
          const req = new Request(url.toString(), {
            method: request.method,
            headers: fromNodeHeaders(request.headers),
            body: typeof body === 'string' ? body : body ? JSON.stringify(body) : undefined,
          });

          const response = await auth.handler(req);
          auditAuthResponse(fastify, request, response.status);
          await completeFollowUp(fastify, request, followUp, response.status);
          reply.status(response.status);
          response.headers.forEach((value, key) => reply.header(key, value));
          return reply.send(response.body ? await response.text() : null);
        } catch (error) {
          // Better Auth reports client-side conditions by throwing an APIError
          // that carries its own status — a rate limit is the common one, since
          // the browser polls `get-session`. Collapsing that into a 500 told the
          // client the server had broken, and the app treated it as a lost
          // session; the caller needs the 429 (and its Retry-After) instead.
          const status = (error as { statusCode?: number }).statusCode;
          if (typeof status === 'number' && status >= 400 && status < 500) {
            // `headers` is a Headers on some paths and a plain object on others
            // (a rate limit carries Retry-After there), so read both shapes.
            const headers = (error as { headers?: Headers | Record<string, string> }).headers;
            if (headers instanceof Headers) {
              headers.forEach((value, key) => reply.header(key, value));
            } else if (headers) {
              for (const [key, value] of Object.entries(headers)) reply.header(key, value);
            }
            auditAuthResponse(fastify, request, status);
            fastify.log.warn({ status, url: request.url }, 'Better Auth rejected the request');
            return reply
              .status(status)
              .send((error as { body?: unknown }).body ?? { error: 'Authentication error' });
          }

          fastify.log.error({ err: error }, 'Better Auth handler error');
          return reply.status(500).send({ error: 'Internal authentication error' });
        }
      },
    });
  }
}

export default fp(betterAuthPlugin, { name: 'better-auth-handler', fastify: '5.x' });
