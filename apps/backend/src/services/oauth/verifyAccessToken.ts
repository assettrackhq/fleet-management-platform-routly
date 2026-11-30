import type { FastifyInstance, FastifyRequest } from 'fastify';
import { hashOAuthToken, OAUTH_ACCESS_TOKEN_PREFIX, oauthConfig } from '../../lib/oauth/config.js';
import { grantedApiScopes } from './scopes.js';

/**
 * Turning an OAuth access token on a request into the person it acts for.
 *
 * TELLING THE TOKENS APART
 *
 * Three things arrive as `Authorization: Bearer`: an API key (`rk_…`), a Better
 * Auth session token (32 alphanumerics, or `token.signature`), and an OAuth
 * access token. The provider is configured to prefix the last with
 * `routly_at_` (lib/oauth/config.ts), so which one a request carries is a
 * string comparison, not a guess and not a database round trip. A token
 * without the prefix is left alone for the session lookup; a token with it is
 * never offered to the session lookup, which could only fail.
 *
 * VERIFYING ONE
 *
 * The token is opaque and the issuer is this process, so verification is one
 * indexed read of `oauth_access_token` by digest — the same digest the
 * provider stored (`hashOAuthToken`). The row must be unexpired and unrevoked,
 * its audience must include the API (RFC 8707: a token minted for another
 * resource is not a key to this one), its client must not be disabled, and the
 * person must still be someone who could sign in: active, not banned, in an
 * active organisation.
 *
 * note: the browser session the grant was approved in is deliberately not
 * consulted. The provider's own introspection does, but its refresh grant does
 * not, so following it would let an agent refresh into tokens that are dead on
 * arrival a week later. A grant ends when it expires, when its tokens are
 * revoked (Connected apps), or when the person loses access — not when a
 * browser tab signs out.
 */

export interface OAuthPrincipal {
  userId: string;
  organizationId: string;
  role: string;
  /** What the grant allows, already narrowed to `OAUTH_GRANTABLE_SCOPES`. */
  scopes: string[];
  /** The client's id: for a metadata-document client, its HTTPS URL. */
  clientId: string;
  email: string;
  name: string | null;
}

/** The bearer token, if it is one of ours. Null for anything else. */
export function readOAuthBearer(request: FastifyRequest): string | null {
  const authorization = request.headers.authorization;
  if (typeof authorization !== 'string') return null;
  const match = /^Bearer\s+(\S+)\s*$/i.exec(authorization);
  const token = match?.[1];
  return token?.startsWith(OAUTH_ACCESS_TOKEN_PREFIX) ? token : null;
}

/**
 * The principal behind an access token, or null when it must be refused.
 *
 * `resource` defaults to the API's own identifier; it is a parameter so a
 * test can prove a token for a different audience is turned away.
 */
export async function verifyOAuthAccessToken(
  fastify: FastifyInstance,
  token: string,
  resource: string | undefined = oauthConfig?.resource
): Promise<OAuthPrincipal | null> {
  if (!resource || !token.startsWith(OAUTH_ACCESS_TOKEN_PREFIX)) return null;
  const digest = hashOAuthToken(token.slice(OAUTH_ACCESS_TOKEN_PREFIX.length));

  const row = await fastify.prisma.oauthAccessToken.findUnique({
    where: { token: digest },
    select: {
      clientId: true,
      scopes: true,
      resources: true,
      expiresAt: true,
      revoked: true,
      client: { select: { disabled: true } },
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          organizationId: true,
          archivedAt: true,
          banned: true,
          banExpires: true,
          Organization: { select: { isActive: true } },
        },
      },
    },
  });

  const now = Date.now();
  if (!row || row.revoked || row.expiresAt.getTime() <= now) return null;
  if (!row.resources.includes(resource)) return null;
  if (row.client.disabled) return null;

  const user = row.user;
  // A token always has a user here: the client-credentials grant is off.
  if (!user || user.archivedAt !== null || !user.organizationId) return null;
  if (user.banned && (!user.banExpires || user.banExpires.getTime() > now)) return null;
  if (!user.Organization.isActive) return null;

  return {
    userId: user.id,
    organizationId: user.organizationId,
    // An agent never acts as SUPER_ADMIN, the same ceiling an API key has
    // (`createBody` in routes/admin/api-keys/schemas.ts): platform-wide power
    // belongs to a person at a keyboard, not to a token a third party holds.
    role: user.role === 'SUPER_ADMIN' ? 'ADMIN' : user.role,
    scopes: grantedApiScopes(row.scopes),
    clientId: row.clientId,
    email: user.email,
    name: user.name,
  };
}
