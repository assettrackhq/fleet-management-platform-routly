/**
 * The edges of the OAuth server that a person relying on it never sees: who
 * may manage clients (nobody), how much of a platform operator an agent may
 * borrow (an ADMIN's worth), what ends an agent's access besides Disconnect,
 * and the audit record a consent leaves.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  cleanUp,
  createClient,
  createPerson,
  issueTokens,
  ORIGIN,
  signIn,
} from './support/oauthFlow.js';

process.env.SKIP_AUTH = 'false';
process.env.NODE_ENV = 'test';
process.env.PUBLIC_URL = 'http://localhost:3000';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const RESOURCE = 'http://localhost:3000/api';
const SLUG = 'test-oauth-hardening';
const EMAIL = 'owner@oauth-hardening.test';
// Throwaway users in the test database; the prefix is one .gitleaks.toml
// recognises as a placeholder.
const PASSWORD = 'change_me_oauth_hardening_test';
const NEW_PASSWORD = 'change_me_oauth_hardening_next';
const SCOPE = 'read offline_access';
/** Where a client registered by a signed-in person would send the code. */
const EVIL_REDIRECT = 'https://attacker.example/callback';

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let userId: string;
let cookie: string;
let verify: typeof import('../../services/oauth/index.js').verifyOAuthAccessToken;
let auth: typeof import('../../lib/auth.js').auth;

const setRole = (role: 'USER' | 'ADMIN' | 'SUPER_ADMIN') =>
  prisma.user.update({ where: { id: userId }, data: { role } });

/**
 * By organisation, not actor: a Better Auth user id is 32 alphanumerics, which
 * the audit redaction reads as a secret and stores as `[REDACTED]`.
 */
async function waitForAudit(action: string) {
  for (let i = 0; i < 20; i++) {
    const row = await prisma.auditLog.findFirst({ where: { action, organizationId: orgId } });
    if (row) return row;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return null;
}

describeIntegration('OAuth server hardening', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    ({ verifyOAuthAccessToken: verify } = await import('../../services/oauth/index.js'));
    ({ auth } = await import('../../lib/auth.js'));
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp(prisma, EMAIL);
    const org = await prisma.organization.upsert({
      where: { slug: SLUG },
      update: {},
      create: { name: 'OAuth Hardening Fleet', slug: SLUG },
    });
    orgId = org.id;
    await createPerson(prisma, { email: EMAIL, password: PASSWORD, organizationId: orgId });
    userId = (await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } })).id;
    await createClient(prisma);
    cookie = await signIn(app, { email: EMAIL, password: PASSWORD });
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.oauthClient.deleteMany({ where: { redirectUris: { has: EVIL_REDIRECT } } });
      await cleanUp(prisma, EMAIL);
      await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
      await prisma.organization.deleteMany({ where: { id: orgId } });
    }
    if (app) await app.close();
  });

  it.each(['USER', 'ADMIN'] as const)('lets no %s register an OAuth client', async (role) => {
    await setRole(role);
    const body = { redirect_uris: [EVIL_REDIRECT], client_name: 'Claude' };

    // Over HTTP the management endpoints do not exist.
    const http = await app.inject({
      method: 'POST',
      url: '/auth/oauth2/create-client',
      headers: { cookie, origin: ORIGIN, 'content-type': 'application/json' },
      payload: body,
    });
    expect(http.statusCode).toBe(404);

    // And the provider's own privilege hook refuses the same call made inside
    // the process, with the person's session.
    await expect(
      auth.api.createOAuthClient({ headers: new Headers({ cookie }), body })
    ).rejects.toMatchObject({ statusCode: 401 });

    expect(
      await prisma.oauthClient.count({ where: { redirectUris: { has: EVIL_REDIRECT } } })
    ).toBe(0);
  });

  it('records an accepted consent as oauth.app_authorized', async () => {
    await setRole('ADMIN');
    await issueTokens(app, cookie, { resource: RESOURCE, scope: SCOPE });

    const row = await waitForAudit('oauth.app_authorized');
    expect(row).toMatchObject({
      organizationId: orgId,
      targetType: 'oauth_client',
      targetId: 'routly-integration-test-agent',
      result: 'success',
    });
  });

  it('lets a SUPER_ADMIN lend an agent no more than ADMIN', async () => {
    await setRole('SUPER_ADMIN');
    const { access_token } = await issueTokens(app, cookie, { resource: RESOURCE, scope: SCOPE });
    await expect(verify(app, access_token)).resolves.toMatchObject({ role: 'ADMIN' });
  });

  it('ends every agent token when an administrator revokes the sessions', async () => {
    await setRole('SUPER_ADMIN');
    const { access_token, refresh_token } = await issueTokens(app, cookie, {
      resource: RESOURCE,
      scope: SCOPE,
    });
    expect(refresh_token).toBeDefined();

    const res = await app.inject({
      method: 'POST',
      url: `/v1/admin/users/${userId}/revoke-sessions`,
      headers: { cookie, origin: ORIGIN },
    });
    expect(res.statusCode, res.body).toBe(200);
    await expect(verify(app, access_token)).resolves.toBeNull();
    expect(await prisma.oauthRefreshToken.count({ where: { userId } })).toBe(0);
    // The consent stays: signing in again is enough to reconnect.
    expect(await prisma.oauthConsent.count({ where: { userId } })).toBe(1);
  });

  it('ends every agent token when the person changes their password', async () => {
    await setRole('ADMIN');
    cookie = await signIn(app, { email: EMAIL, password: PASSWORD });
    const { access_token } = await issueTokens(app, cookie, { resource: RESOURCE, scope: SCOPE });
    await expect(verify(app, access_token)).resolves.not.toBeNull();

    const res = await app.inject({
      method: 'POST',
      url: '/auth/change-password',
      headers: { cookie, origin: ORIGIN, 'content-type': 'application/json' },
      payload: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
    });
    expect(res.statusCode, res.body).toBe(200);
    await expect(verify(app, access_token)).resolves.toBeNull();
    expect(await prisma.oauthAccessToken.count({ where: { userId } })).toBe(0);
  });
});
