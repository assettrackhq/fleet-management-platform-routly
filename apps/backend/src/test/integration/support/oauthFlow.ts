import { createHash, randomBytes } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import type { FastifyInstance } from 'fastify';

/**
 * The moving parts of an OAuth authorization-code flow against the real app,
 * for `oauthProvider.test.ts`: a person who can sign in, a registered public
 * client, and PKCE.
 */

const CLIENT_ID = 'routly-integration-test-agent';
export const REDIRECT_URI = 'http://127.0.0.1:9999/callback';
export const ORIGIN = (process.env.CORS_ORIGIN || 'http://localhost:3000').split(',')[0].trim();

export function pkce() {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}

/** A person, made the way scripts/create-admin.ts makes one. */
export async function createPerson(
  prisma: PrismaClient,
  person: { email: string; password: string; organizationId: string }
) {
  const bootstrap = betterAuth({
    database: prismaAdapter(prisma, { provider: 'postgresql' }),
    advanced: { database: { generateId: false } },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => ({
            data: { ...session, organizationId: person.organizationId },
          }),
        },
      },
      account: {
        create: {
          before: async (account) => ({
            data: { ...account, organizationId: person.organizationId },
          }),
        },
      },
    },
    session: {
      additionalFields: { organizationId: { type: 'string', required: true, input: false } },
    },
    account: {
      additionalFields: { organizationId: { type: 'string', required: true, input: false } },
    },
    secret: process.env.BETTER_AUTH_SECRET,
    emailAndPassword: { enabled: true, disableSignUp: false },
    user: {
      additionalFields: {
        organizationId: { type: 'string', required: true, input: true },
        archivedAt: { type: 'date', required: false, input: false },
      },
    },
  });
  await bootstrap.api.signUpEmail({ body: { ...person, name: 'Agent Owner' } });
  await prisma.user.update({
    where: { email: person.email },
    data: { role: 'MANAGER', emailVerified: true, archivedAt: null },
  });
}

/** A public client (PKCE, no secret), as a metadata document would describe one. */
export async function createClient(prisma: PrismaClient) {
  await prisma.oauthClient.create({
    data: {
      clientId: CLIENT_ID,
      name: 'Integration test agent',
      redirectUris: [REDIRECT_URI],
      tokenEndpointAuthMethod: 'none',
      grantTypes: ['authorization_code', 'refresh_token'],
      responseTypes: ['code'],
      scopes: ['read', 'write', 'commands', 'admin', 'offline_access'],
      requirePKCE: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  });
}

export async function signIn(
  app: FastifyInstance,
  credentials: { email: string; password: string }
): Promise<string> {
  const res = await app.inject({
    method: 'POST',
    url: '/auth/sign-in/email',
    headers: { origin: ORIGIN, 'content-type': 'application/json' },
    payload: credentials,
  });
  if (res.statusCode !== 200) throw new Error(`sign-in failed: ${res.statusCode} ${res.body}`);
  const setCookie = res.headers['set-cookie'];
  const cookies = Array.isArray(setCookie) ? setCookie : [setCookie ?? ''];
  return cookies.map((c) => c.split(';')[0]).join('; ');
}

export function authorizeUrl(params: { challenge: string; resource: string; scope: string }) {
  const query = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    scope: params.scope,
    state: 'state-123',
    code_challenge: params.challenge,
    code_challenge_method: 'S256',
    resource: params.resource,
  });
  return `/auth/oauth2/authorize?${query}`;
}

/** POST /auth/oauth2/token, form-encoded as RFC 6749 requires. */
export function token(app: FastifyInstance, form: Record<string, string>) {
  return app.inject({
    method: 'POST',
    url: '/auth/oauth2/token',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    payload: new URLSearchParams({ client_id: CLIENT_ID, ...form }).toString(),
  });
}

export async function cleanUp(prisma: PrismaClient, email: string) {
  const where = { clientId: CLIENT_ID };
  await prisma.oauthAccessToken.deleteMany({ where });
  await prisma.oauthRefreshToken.deleteMany({ where });
  await prisma.oauthConsent.deleteMany({ where });
  await prisma.oauthClient.deleteMany({ where });
  const users = await prisma.user.findMany({ where: { email }, select: { id: true } });
  const ids = users.map((u) => u.id);
  await prisma.session.deleteMany({ where: { userId: { in: ids } } });
  await prisma.account.deleteMany({ where: { userId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
}

/**
 * The whole flow for a person who is already signed in, ending in the token
 * response. The consent step is skipped when the provider skips it: once a
 * person has approved these scopes, authorize goes straight to the callback.
 */
export async function issueTokens(
  app: FastifyInstance,
  cookie: string,
  params: { resource: string; scope: string }
): Promise<{ access_token: string; refresh_token?: string }> {
  const { verifier, challenge } = pkce();
  const start = await app.inject({
    method: 'GET',
    url: authorizeUrl({ challenge, ...params }),
    headers: { cookie },
  });
  let location = String(start.headers.location ?? '');
  if (location.startsWith('/oauth/consent')) {
    const consent = await app.inject({
      method: 'POST',
      url: '/auth/oauth2/consent',
      headers: { cookie, origin: ORIGIN, accept: 'application/json' },
      payload: { accept: true, oauth_query: location.split('?')[1] },
    });
    location = consent.json().url;
  }
  const res = await token(app, {
    grant_type: 'authorization_code',
    code: new URL(location).searchParams.get('code') ?? '',
    redirect_uri: REDIRECT_URI,
    code_verifier: verifier,
    resource: params.resource,
  });
  if (res.statusCode !== 200) throw new Error(`token failed: ${res.statusCode} ${res.body}`);
  return res.json();
}
