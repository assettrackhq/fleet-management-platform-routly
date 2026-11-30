import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { config } from '../../config/env.js';
import { auth } from '../../lib/auth.js';
import { oauthConfig } from '../../lib/oauth/config.js';
import { OAUTH_SUPPORTED_SCOPES } from '../../lib/oauth/provider.js';
import { responseSchemas } from '../../lib/openapi/response.js';
import { notFound } from '../../utils/httpErrors.js';

/**
 * OAuth discovery: how an agent goes from "here is an API URL" to a token.
 *
 * Served at the origin root, not under `/api`, because that is where RFC 9728
 * and RFC 8414 put them. nginx and the Vite dev proxy forward
 * `/.well-known/oauth-*` to the backend unchanged (every other path the backend
 * sees has had `/api` stripped). Each document is served at both spellings a
 * client may try: path-inserted for our resource and issuer (`…/api`,
 * `…/api/auth`, the RFC form), and bare (what the MCP spec falls back to).
 *
 * Public, cacheable and readable cross-origin: a browser-based MCP client
 * fetches these from its own origin. 404 when PUBLIC_URL is unset.
 */

const CACHE = 'public, max-age=300';

const protectedResource = z.looseObject({
  resource: z
    .string()
    .describe('The API as an OAuth protected resource; the audience of every token.'),
  authorization_servers: z.array(z.string()).describe('Issuer of the tokens this API accepts.'),
  scopes_supported: z.array(z.string()).describe('Scopes an agent may be granted.'),
  bearer_methods_supported: z.array(z.string()).describe('Only the Authorization header.'),
  resource_name: z.string().describe('Human-readable name of the resource.'),
  resource_documentation: z.string().optional().describe('Interactive API documentation.'),
});

const authorizationServer = z.looseObject({
  issuer: z.string().describe('Issuer identifier; equals the `iss` returned with every code.'),
  authorization_endpoint: z.string().describe('Where the browser is sent to authorize.'),
  token_endpoint: z.string().describe('Where a code or refresh token is exchanged.'),
  scopes_supported: z.array(z.string()).optional().describe('Scopes a client may request.'),
  code_challenge_methods_supported: z.array(z.string()).describe('PKCE methods: S256 only.'),
  client_id_metadata_document_supported: z
    .boolean()
    .optional()
    .describe('Clients identify themselves with an HTTPS metadata-document URL.'),
});

const resourceResponses = responseSchemas({ 200: protectedResource });
const serverResponses = responseSchemas({ 200: authorizationServer });

function docsEnabled(): boolean {
  // The same rule plugins.ts uses to mount /docs.
  return config.ENABLE_API_DOCS || config.NODE_ENV !== 'production';
}

function publicMetadata(reply: FastifyReply): FastifyReply {
  return reply.header('Cache-Control', CACHE).header('Access-Control-Allow-Origin', '*');
}

export default async function wellKnownRoutes(fastify: FastifyInstance) {
  for (const url of [
    '/.well-known/oauth-protected-resource',
    '/.well-known/oauth-protected-resource/api',
  ]) {
    fastify.get(
      url,
      {
        schema: {
          operationId: url.endsWith('/api')
            ? 'getProtectedResourceMetadataForApi'
            : 'getProtectedResourceMetadata',
          summary: 'OAuth protected resource metadata (RFC 9728)',
          description:
            'Public, no authentication. Served at the origin root, not under /api. Names the API as an OAuth protected resource, the authorization server that issues its tokens, and the scopes an agent may be granted. An MCP client reaches it from the resource_metadata URL in the WWW-Authenticate header of any 401. 404 when the deployment has not set PUBLIC_URL.',
          tags: ['auth'],
          response: resourceResponses.response,
        },
        config: { responseSchemas: resourceResponses.check },
      },
      async (_request: FastifyRequest, reply: FastifyReply) => {
        if (!oauthConfig) notFound('OAuth is not configured on this deployment');
        return publicMetadata(reply).send({
          resource: oauthConfig.resource,
          authorization_servers: [oauthConfig.issuer],
          scopes_supported: OAUTH_SUPPORTED_SCOPES.filter((scope) => scope !== 'offline_access'),
          bearer_methods_supported: ['header'],
          resource_name: 'Routly API',
          ...(docsEnabled() ? { resource_documentation: `${oauthConfig.resource}/docs` } : {}),
        });
      }
    );
  }

  for (const url of [
    '/.well-known/oauth-authorization-server',
    '/.well-known/oauth-authorization-server/api/auth',
  ]) {
    fastify.get(
      url,
      {
        schema: {
          operationId: url.endsWith('/auth')
            ? 'getAuthorizationServerMetadataForIssuer'
            : 'getAuthorizationServerMetadata',
          summary: 'OAuth authorization server metadata (RFC 8414)',
          description:
            'Public, no authentication. Served at the origin root, not under /api. The authorization server behind the API: authorization and token endpoints (authorization code with PKCE S256, refresh tokens), supported scopes, and Client ID Metadata Document support. Dynamic client registration is not offered. 404 when the deployment has not set PUBLIC_URL.',
          tags: ['auth'],
          response: serverResponses.response,
        },
        config: { responseSchemas: serverResponses.check },
      },
      async (_request: FastifyRequest, reply: FastifyReply) => {
        if (!oauthConfig) notFound('OAuth is not configured on this deployment');
        return publicMetadata(reply).send(await auth.api.getOAuthServerConfig());
      }
    );
  }
}
