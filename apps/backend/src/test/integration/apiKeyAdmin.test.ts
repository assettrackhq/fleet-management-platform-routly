/**
 * Issuing API keys with scopes through /v1/admin/api-keys.
 *
 * SKIP_AUTH headers stand in for the signed-in admin: the route refuses any
 * machine credential, so the caller here is always a person.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'test-api-key-admin';
const EMAIL = 'admin@api-key-admin.test';

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let adminId: string;

function headers() {
  return { 'x-test-org-id': orgId, 'x-test-user-id': adminId, 'x-test-role': 'ADMIN' };
}

function create(payload: Record<string, unknown>) {
  return app.inject({ method: 'POST', url: '/v1/admin/api-keys', headers: headers(), payload });
}

async function cleanUp() {
  const org = await prisma.organization.findUnique({ where: { slug: SLUG } });
  if (!org) return;
  await prisma.auditLog.deleteMany({ where: { organizationId: org.id } });
  await prisma.apiKey.deleteMany({ where: { organizationId: org.id } });
  await prisma.user.deleteMany({ where: { email: EMAIL } });
  await prisma.organization.delete({ where: { id: org.id } });
}

describeIntegration('Issuing API keys with scopes', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();

    const org = await prisma.organization.create({ data: { name: 'Key Admin', slug: SLUG } });
    orgId = org.id;
    const admin = await prisma.user.create({
      data: { email: EMAIL, name: 'Admin', role: 'ADMIN', organizationId: orgId, archivedAt: null },
    });
    adminId = admin.id;
  });

  afterAll(async () => {
    if (prisma) await cleanUp();
    if (app) await app.close();
  });

  it('defaults to read only', async () => {
    const res = await create({ name: 'Default' });
    expect(res.statusCode).toBe(201);
    expect(res.json().scopes).toEqual(['read']);
  });

  it('stores the scopes asked for, once each, and lists them', async () => {
    const res = await create({
      name: 'Immobiliser bot',
      role: 'ADMIN',
      scopes: ['read', 'write', 'commands:control', 'write'],
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().scopes).toEqual(['read', 'write', 'commands:control']);

    const list = await app.inject({ method: 'GET', url: '/v1/admin/api-keys', headers: headers() });
    const listed = list.json().data.find((row: { id: string }) => row.id === res.json().id);
    expect(listed.scopes).toEqual(['read', 'write', 'commands:control']);
  });

  it('audits the scopes it was issued with', async () => {
    const res = await create({ name: 'Audited', role: 'MANAGER', scopes: ['read', 'commands'] });
    expect(res.statusCode).toBe(201);

    let row = null;
    for (let attempt = 0; attempt < 20 && !row; attempt++) {
      row = await prisma.auditLog.findFirst({
        where: { action: 'apikey.created', targetId: res.json().id },
      });
      if (!row) await new Promise((resolve) => setTimeout(resolve, 50));
    }
    expect(row?.actorType).toBe('USER');
    expect(row?.changes).toMatchObject({ after: { scopes: ['read', 'commands'] } });
  });

  it.each([
    ['USER', ['commands']],
    ['MANAGER', ['commands:control']],
    ['MANAGER', ['admin']],
  ])('refuses a %s key with %j', async (role, scopes) => {
    const res = await create({ name: 'Too much', role, scopes });
    expect(res.statusCode).toBe(400);
  });

  it('names the key behind an API_KEY row in the audit trail', async () => {
    const issued = await create({ name: 'Trail key' });
    const keyId = issued.json().id;
    await prisma.auditLog.create({
      data: {
        organizationId: orgId,
        action: 'vehicle.updated',
        actorId: adminId,
        actorType: 'API_KEY',
        apiKeyId: keyId,
        result: 'success',
      },
    });

    const res = await app.inject({
      method: 'GET',
      url: `/v1/admin/audit?apiKeyId=${keyId}`,
      headers: { ...headers(), 'x-test-role': 'SUPER_ADMIN' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(1);
    expect(res.json().data[0]).toMatchObject({
      actorType: 'API_KEY',
      apiKeyId: keyId,
      apiKey: { id: keyId, name: 'Trail key', prefix: issued.json().prefix },
    });
  });

  it.each([[[]], [['root']]])('refuses scopes %j', async (scopes) => {
    const res = await create({ name: 'Bad scopes', scopes });
    expect(res.statusCode).toBe(400);
  });
});
