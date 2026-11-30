/**
 * Routly as an OAuth 2.1 authorization server, end to end: sign-in, consent,
 * code-for-token swap with PKCE, audience binding, refresh rotation and
 * disconnect. The tests share the tokens the consent step issues, so they stay
 * in one file in order. Discovery is in oauthProvider.metadata.test.ts.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ISSUER, RESOURCE } from './oauthProvider.fixtures.js';
import {
  authorizeUrl,
  cleanUp,
  createClient,
  createPerson,
  ORIGIN,
  pkce,
  REDIRECT_URI,
  signIn,
  token,
} from './support/oauthFlow.js';

process.env.SKIP_AUTH = 'false';
process.env.NODE_ENV = 'test';
process.env.PUBLIC_URL = 'http://localhost:3000';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'test-oauth-provider-flow';
const EMAIL = 'owner@oauth-provider-flow.test';
// A throwaway user in the test database; the prefix is one .gitleaks.toml
// recognises as a placeholder.
const PASSWORD = 'change_me_oauth_provider_test';

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let cookie: string;
let verify: typeof import('../../services/oauth/index.js').verifyOAuthAccessToken;
const { verifier, challenge } = pkce();
const tokens: { access?: string; refresh?: string } = {};

describeIntegration('OAuth authorization server', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    ({ verifyOAuthAccessToken: verify } = await import('../../services/oauth/index.js'));
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp(prisma, EMAIL);
    const org = await prisma.organization.upsert({
      where: { slug: SLUG },
      update: {},
      create: { name: 'OAuth Provider Fleet', slug: SLUG },
    });
    orgId = org.id;
    await createPerson(prisma, { email: EMAIL, password: PASSWORD, organizationId: orgId });
    await createClient(prisma);
    cookie = await signIn(app, { email: EMAIL, password: PASSWORD });
  });

  afterAll(async () => {
    if (prisma) {
      await cleanUp(prisma, EMAIL);
      await prisma.organization.deleteMany({ where: { id: orgId } });
    }
    if (app) await app.close();
  });

  it('sends a signed-out browser to /login with a signed query', async () => {
    const url = authorizeUrl({ challenge, resource: RESOURCE, scope: 'read write offline_access' });
    const res = await app.inject({ method: 'GET', url });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toMatch(/^\/login\?.*sig=/);
  });

  it('continues the flow from the login page once the person signs in', async () => {
    const url = authorizeUrl({ challenge, resource: RESOURCE, scope: 'read write offline_access' });
    const login = (await app.inject({ method: 'GET', url })).headers.location as string;
    const res = await app.inject({
      method: 'POST',
      url: '/auth/sign-in/email',
      headers: { origin: ORIGIN, 'content-type': 'application/json' },
      payload: { email: EMAIL, password: PASSWORD, oauth_query: login.split('?')[1] },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      redirect: true,
      url: expect.stringMatching(/^\/oauth\/consent\?/),
    });
  });

  it('issues an audience-bound token after consent, which the API accepts', async () => {
    const url = authorizeUrl({ challenge, resource: RESOURCE, scope: 'read write offline_access' });
    const consentPage = await app.inject({ method: 'GET', url, headers: { cookie } });
    expect(consentPage.headers.location).toMatch(/^\/oauth\/consent\?/);

    const consent = await app.inject({
      method: 'POST',
      url: '/auth/oauth2/consent',
      headers: { cookie, origin: ORIGIN, accept: 'application/json' },
      payload: {
        accept: true,
        oauth_query: (consentPage.headers.location as string).split('?')[1],
      },
    });
    expect(consent.statusCode).toBe(200);
    const callback = new URL(consent.json().url);
    expect(`${callback.origin}${callback.pathname}`).toBe(REDIRECT_URI);
    expect(callback.searchParams.get('iss')).toBe(ISSUER);
    expect(callback.searchParams.get('state')).toBe('state-123');

    const res = await token(app, {
      grant_type: 'authorization_code',
      code: callback.searchParams.get('code') ?? '',
      redirect_uri: REDIRECT_URI,
      code_verifier: verifier,
      resource: RESOURCE,
    });
    expect(res.statusCode, res.body).toBe(200);
    const body = res.json();
    expect(body.access_token).toMatch(/^routly_at_/);
    expect(body.refresh_token).toMatch(/^routly_rt_/);
    expect(body.expires_in).toBe(3600);
    tokens.access = body.access_token;
    tokens.refresh = body.refresh_token;

    await expect(verify(app, body.access_token)).resolves.toMatchObject({
      organizationId: orgId,
      role: 'MANAGER',
      scopes: ['read', 'write'],
      clientId: 'routly-integration-test-agent',
      email: EMAIL,
    });
  });

  it('lets the token call the API within its scopes', async () => {
    const bearer = { authorization: `Bearer ${tokens.access}` };
    const read = await app.inject({ method: 'GET', url: '/v1/vehicles', headers: bearer });
    expect(read.statusCode, read.body).toBe(200);

    // Granted read and write, not admin: the admin area is refused even for a
    // person whose role would otherwise get past its guard.
    const admin = await app.inject({ method: 'GET', url: '/v1/admin/audit', headers: bearer });
    expect(admin.statusCode).toBe(403);
    expect(admin.json().detail ?? admin.body).toContain("'admin' scope");
  });

  it('refuses the same token for a different audience', async () => {
    await expect(
      verify(app, tokens.access ?? '', 'https://other.example.com/api')
    ).resolves.toBeNull();
  });

  it('rotates the refresh token and refuses the old one', async () => {
    const first = await token(app, {
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh ?? '',
    });
    expect(first.statusCode, first.body).toBe(200);
    expect(first.json().refresh_token).not.toBe(tokens.refresh);
    tokens.access = first.json().access_token;
    await expect(verify(app, tokens.access ?? '')).resolves.not.toBeNull();

    const replay = await token(app, {
      grant_type: 'refresh_token',
      refresh_token: tokens.refresh ?? '',
    });
    expect(replay.statusCode).toBe(400);
  });

  it('lists the app under connected apps and kills its tokens when disconnected', async () => {
    const list = await app.inject({
      method: 'GET',
      url: '/v1/users/me/connected-apps',
      headers: { cookie },
    });
    expect(list.statusCode).toBe(200);
    const [grant] = list.json().data;
    expect(grant).toMatchObject({ name: 'Integration test agent', scopes: ['read', 'write'] });

    const res = await app.inject({
      method: 'DELETE',
      url: `/v1/users/me/connected-apps/${grant.id}`,
      headers: { cookie },
    });
    expect(res.statusCode).toBe(204);
    await expect(verify(app, tokens.access ?? '')).resolves.toBeNull();
    const after = await app.inject({
      method: 'GET',
      url: '/v1/vehicles',
      headers: { authorization: `Bearer ${tokens.access}` },
    });
    expect(after.statusCode).toBe(401);
  });
});
