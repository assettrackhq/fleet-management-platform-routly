/**
 * User preferences table-columns roundtrip.
 *
 * `tableColumns` generalises `fleetColumns` per record table. The fleet table
 * reads `tableColumns.fleet` with `fleetColumns` as its fallback, so the move
 * loses nobody's arrangement — and this file pins that contract at the HTTP
 * layer.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Set test environment before imports
process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const shouldRunIntegrationTests = process.env.RUN_INTEGRATION_TESTS === 'true';
const describeIntegration = shouldRunIntegrationTests ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
let testOrgId: string;
let testUserId: string;

function authHeaders() {
  return {
    'x-test-org-id': testOrgId,
    'x-test-user-id': testUserId,
    'x-test-role': 'ADMIN',
  };
}

describeIntegration('User Preferences Table Columns', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');

    app = await buildApp({ logger: false });
    await app.ready();

    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-table-columns' },
      update: {},
      create: { name: 'Test Table Columns Org', slug: 'test-table-columns' },
    });
    testOrgId = org.id;

    const user = await prisma.user.upsert({
      where: { email: 'test-table-columns@integration.com' },
      update: { organizationId: testOrgId },
      create: {
        email: 'test-table-columns@integration.com',
        name: 'Test Table Columns User',
        role: 'ADMIN',
        organizationId: testOrgId,
      },
    });
    testUserId = user.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.userPreferences.deleteMany({ where: { userId: testUserId } });
    await prisma.user.deleteMany({ where: { organizationId: testOrgId } });
    await prisma.organization.deleteMany({ where: { id: testOrgId } });
    if (app) await app.close();
  });

  it('round-trips table columns per table id', async () => {
    const patch = await app.inject({
      method: 'PATCH',
      url: '/v1/users/me/preferences',
      headers: authHeaders(),
      payload: { tableColumns: { fleet: ['name', 'status'], trips: null } },
    });
    expect(patch.statusCode).toBe(200);
    expect(JSON.parse(patch.body).tableColumns).toEqual({ fleet: ['name', 'status'], trips: null });

    const get = await app.inject({
      method: 'GET',
      url: '/v1/users/me/preferences',
      headers: authHeaders(),
    });
    expect(get.statusCode).toBe(200);
    expect(JSON.parse(get.body).tableColumns).toEqual({ fleet: ['name', 'status'], trips: null });
  });

  it('rejects table ids and column lists outside the bounds', async () => {
    const badId = await app.inject({
      method: 'PATCH',
      url: '/v1/users/me/preferences',
      headers: authHeaders(),
      payload: { tableColumns: { 'not a table id!!': ['name'] } },
    });
    expect(badId.statusCode).toBe(400);

    const tooMany = await app.inject({
      method: 'PATCH',
      url: '/v1/users/me/preferences',
      headers: authHeaders(),
      payload: {
        tableColumns: Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`t${i}`, ['a']])),
      },
    });
    expect(tooMany.statusCode).toBe(400);
  });
});
