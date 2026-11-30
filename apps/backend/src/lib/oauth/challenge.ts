import type { FastifyRequest } from 'fastify';
import { oauthConfig } from './config.js';

/**
 * The `WWW-Authenticate` header on a 401 from the API.
 *
 * This is how an MCP client that has never heard of Routly finds out where to
 * sign in: it calls the API, gets a 401, follows `resource_metadata` (RFC 9728
 * §5.1) to the protected-resource document, and from there to the
 * authorization server. Without the header a client has to guess well-known
 * URLs, and the MCP spec only promises it will try.
 *
 * `error="invalid_token"` when a bearer token was presented and refused (RFC
 * 6750 §3.1), so the client refreshes or re-authorizes rather than retrying.
 * Nothing when OAuth is off (no PUBLIC_URL): there is no metadata to point to.
 */
export function bearerChallenge(request: Pick<FastifyRequest, 'headers'>): string | null {
  if (!oauthConfig) return null;
  const parts = [`resource_metadata="${oauthConfig.resourceMetadataUrl}"`];
  const authorization = request.headers.authorization;
  if (typeof authorization === 'string' && /^Bearer\s/i.test(authorization)) {
    parts.push('error="invalid_token"');
  }
  return `Bearer ${parts.join(', ')}`;
}
