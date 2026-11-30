import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;
let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let userId: string;

const profile = {
  ownershipStatus: 'FINANCE_LEASE',
  emissionStandard: 'Euro 6d',
  grossWeightKg: 40_000,
  lengthMm: 16_500,
  widthMm: 2550,
  heightMm: 4000,
};

describeIntegration('Vehicle profile persistence', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    const org = await prisma.organization.create({
      data: { name: 'Vehicle profile', slug: `vehicle-profile-${Date.now()}` },
    });
    orgId = org.id;
    const user = await prisma.user.create({
      data: {
        email: `${orgId}@integration.com`,
        name: 'Profile Admin',
        role: 'ADMIN',
        organizationId: orgId,
      },
    });
    userId = user.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.delete({ where: { id: orgId } });
    await app?.close();
  });

  it('round-trips creation, updates and null clearing through detail and list', async () => {
    const headers = { 'x-test-org-id': orgId, 'x-test-user-id': userId, 'x-test-role': 'ADMIN' };
    const created = await app.inject({
      method: 'POST',
      url: '/v1/vehicles',
      headers,
      payload: { name: 'Profile truck', plateNumber: 'PRF 217', ...profile },
    });
    expect(created.statusCode, created.body).toBe(201);
    expect(created.json()).toMatchObject(profile);
    const id = created.json().id;
    const detail = await app.inject({ method: 'GET', url: `/v1/vehicles/${id}`, headers });
    expect(detail.statusCode, detail.body).toBe(200);
    expect(detail.json()).toMatchObject(profile);

    const changed = {
      ownershipStatus: 'OPERATING_LEASE',
      emissionStandard: 'Euro 6e',
      grossWeightKg: 42_000,
      lengthMm: 17_000,
      widthMm: 2600,
      heightMm: 4100,
    };
    const updated = await app.inject({
      method: 'PATCH',
      url: `/v1/vehicles/${id}`,
      headers,
      payload: changed,
    });
    expect(updated.statusCode, updated.body).toBe(200);
    expect(updated.json()).toMatchObject(changed);
    const list = await app.inject({ method: 'GET', url: '/v1/vehicles', headers });
    expect(list.statusCode, list.body).toBe(200);
    expect(list.json().data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id, ...changed })])
    );
    const reread = await app.inject({ method: 'GET', url: `/v1/vehicles/${id}`, headers });
    expect(reread.json()).toMatchObject(changed);

    // Bypass Zod: a direct database write must still uphold physical positivity.
    await expect(
      prisma.$executeRaw`UPDATE "vehicle" SET "gross_weight_kg" = 0 WHERE "id" = ${id}`
    ).rejects.toThrow(/vehicle_gross_weight_kg_positive/);
    expect(await prisma.vehicle.findUnique({ where: { id } })).toMatchObject(changed);

    const cleared = Object.fromEntries(Object.keys(profile).map((key) => [key, null]));
    const response = await app.inject({
      method: 'PATCH',
      url: `/v1/vehicles/${id}`,
      headers,
      payload: cleared,
    });
    expect(response.statusCode, response.body).toBe(200);
    expect(response.json()).toMatchObject(cleared);
    const clearedRead = await app.inject({ method: 'GET', url: `/v1/vehicles/${id}`, headers });
    expect(clearedRead.json()).toMatchObject(cleared);
  });
});
