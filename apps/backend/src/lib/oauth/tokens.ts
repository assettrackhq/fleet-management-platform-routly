import type { FastifyInstance } from 'fastify';

/**
 * Deletes every OAuth token a person holds, across all their connected apps,
 * as two statements for the caller's transaction.
 *
 * For the moments a person's sessions are ended on purpose — signed out
 * everywhere, a password changed, an account deactivated. Those are the
 * answers to "someone else has my account", and an agent authorised from that
 * account is part of what they have: a refresh token outlives every session
 * by weeks. The consent rows stay, so an app the person really did connect
 * comes back with one sign-in rather than a fresh consent screen.
 */
export function deleteOAuthTokensOf(prisma: FastifyInstance['prisma'], userId: string) {
  return [
    // Access tokens first: they reference the refresh tokens.
    prisma.oauthAccessToken.deleteMany({ where: { userId } }),
    prisma.oauthRefreshToken.deleteMany({ where: { userId } }),
  ] as const;
}
