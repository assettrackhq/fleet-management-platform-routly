/**
 * POST /v1/admin/users with a real Better Auth session.
 *
 * Creating a user goes through Better Auth's admin API, which checks the
 * caller's own session — the SKIP_AUTH headers every other suite uses do not
 * get past it. So this suite signs in for real: a super-admin is made the way
 * `scripts/create-admin.ts` makes one, signs in through `/auth/sign-in/email`,
 * and calls the route with the session cookie it got back. Under
 * NODE_ENV=test the response check throws on a body the 201 schema does not
 * describe.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.SKIP_AUTH = 'false';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'test-admin-users-session';
const ADMIN_EMAIL = 'root@admin-users-session.test';
// A throwaway user in the test database; the prefix is one .gitleaks.toml
// recognises as a placeholder.
const ADMIN_PASSWORD = 'change_me_admin_session_test';
const INVITED_EMAIL = 'invited@admin-users-session.test';
const ORIGIN = (process.env.CORS_ORIGIN || 'http://localhost:3000').split(',')[0].trim();

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let cookie: string;

async function cleanUp() {
  const emails = [ADMIN_EMAIL, INVITED_EMAIL];
  const users = await prisma.user.findMany({
    where: { email: { in: emails } },
    select: { id: true },
  });
  const ids = users.map((u) => u.id);
  await prisma.session.deleteMany({ where: { userId: { in: ids } } });
  await prisma.account.deleteMany({ where: { userId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
}

describeIntegration('POST /v1/admin/users with a live session', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();

    const org = await prisma.organization.upsert({
      where: { slug: SLUG },
      update: {},
      create: { name: 'Admin Users Session', slug: SLUG },
    });
    orgId = org.id;

    // Sign-up is closed on the real instance; the bootstrap one opens it for a
    // moment, exactly as the create-admin script does.
    const bootstrap = betterAuth({
      database: prismaAdapter(prisma, { provider: 'postgresql' }),
      advanced: { database: { generateId: false } },
      databaseHooks: {
        session: {
          create: { before: async (session) => ({ data: { ...session, organizationId: orgId } }) },
        },
        account: {
          create: { before: async (account) => ({ data: { ...account, organizationId: orgId } }) },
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
    await bootstrap.api.signUpEmail({
      body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, name: 'Root', organizationId: orgId },
    });
    await prisma.user.update({
      where: { email: ADMIN_EMAIL },
      data: { role: 'SUPER_ADMIN', emailVerified: true, archivedAt: null },
    });

    const signIn = await app.inject({
      method: 'POST',
      url: '/auth/sign-in/email',
      headers: { origin: ORIGIN, 'content-type': 'application/json' },
      payload: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    expect(signIn.statusCode).toBe(200);
    const setCookie = signIn.headers['set-cookie'];
    const cookies = Array.isArray(setCookie) ? setCookie : [setCookie ?? ''];
    cookie = cookies.map((c) => c.split(';')[0]).join('; ');
    expect(cookie).toContain('session_token');
  });

  afterAll(async () => {
    if (prisma) {
      await cleanUp();
      await prisma.organization.deleteMany({ where: { id: orgId } });
    }
    if (app) await app.close();
  });

  it('creates the user and answers 201 with its id and email', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/admin/users',
      headers: { cookie, origin: ORIGIN },
      payload: {
        email: INVITED_EMAIL,
        password: 'another-long-password-42',
        name: 'Invited',
        role: 'USER',
        organizationId: orgId,
      },
    });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toEqual({ id: expect.any(String), email: INVITED_EMAIL });

    const stored = await prisma.user.findUnique({ where: { email: INVITED_EMAIL } });
    expect(stored).toMatchObject({ organizationId: orgId, role: 'USER' });
  });

  it('refuses the same call without a session', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/admin/users',
      headers: { origin: ORIGIN },
      payload: {
        email: 'nobody@x.test',
        password: 'x'.repeat(12),
        name: 'N',
        role: 'USER',
        organizationId: orgId,
      },
    });
    expect(res.statusCode).toBe(401);
  });
});
