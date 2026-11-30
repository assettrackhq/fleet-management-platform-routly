import type { FastifyInstance } from 'fastify';
import { deleteOAuthTokensOf } from '../../lib/oauth/tokens.js';
import { grantedApiScopes } from './scopes.js';

export { deleteOAuthTokensOf };

/**
 * The agents a person has let act for them, and taking that back.
 *
 * A grant is a consent row (what they agreed to) plus the tokens issued under
 * it. Better Auth's own delete-consent endpoint removes only the row, which
 * leaves a working refresh token behind — an app that looked disconnected
 * would keep its access for a month. Disconnecting here deletes all three in
 * one transaction, so the next request the agent makes is refused.
 */

export interface ConnectedApp {
  id: string;
  clientId: string;
  name: string | null;
  uri: string | null;
  icon: string | null;
  scopes: string[];
  createdAt: string;
  updatedAt: string;
}

export async function listConnectedApps(
  fastify: FastifyInstance,
  userId: string
): Promise<ConnectedApp[]> {
  const consents = await fastify.prisma.oauthConsent.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      clientId: true,
      scopes: true,
      createdAt: true,
      updatedAt: true,
      client: { select: { name: true, uri: true, icon: true } },
    },
  });

  return consents.map((consent) => ({
    id: consent.id,
    clientId: consent.clientId,
    name: consent.client.name,
    uri: consent.client.uri,
    icon: consent.client.icon,
    scopes: grantedApiScopes(consent.scopes),
    createdAt: consent.createdAt.toISOString(),
    updatedAt: consent.updatedAt.toISOString(),
  }));
}

/**
 * Ends one grant of this person's. False when there is no such grant of
 * theirs, which the route reports as 404 whether the id is unknown or belongs
 * to somebody else.
 */
export async function revokeConnectedApp(
  fastify: FastifyInstance,
  userId: string,
  consentId: string
): Promise<boolean> {
  const consent = await fastify.prisma.oauthConsent.findFirst({
    where: { id: consentId, userId },
    select: { clientId: true },
  });
  if (!consent) return false;

  const owner = { userId, clientId: consent.clientId };
  await fastify.prisma.$transaction([
    // Access tokens first: they reference the refresh tokens.
    fastify.prisma.oauthAccessToken.deleteMany({ where: owner }),
    fastify.prisma.oauthRefreshToken.deleteMany({ where: owner }),
    fastify.prisma.oauthConsent.deleteMany({ where: owner }),
  ]);
  return true;
}
