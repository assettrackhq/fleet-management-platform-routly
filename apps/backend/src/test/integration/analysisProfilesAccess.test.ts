/**
 * Analysis profiles read through a grant-restricted USER (#204): the resolved
 * profile, the override list and the inheritance explanation each stop at the
 * vehicles and groups the caller was granted, and answer 404 past them.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'test-profiles-access';

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let userId: string;
let grantedGroup: string;
let childGroup: string;
let otherGroup: string;
let grantedVehicle: string;
let otherVehicle: string;

function get(url: string, role = 'USER') {
  return app.inject({
    method: 'GET',
    url,
    headers: { 'x-test-org-id': orgId, 'x-test-user-id': userId, 'x-test-role': role },
  });
}

async function cleanUp() {
  const org = await prisma.organization.findUnique({ where: { slug: SLUG } });
  if (!org) return;
  await prisma.vehicle.deleteMany({ where: { organizationId: org.id } });
  await prisma.group.deleteMany({ where: { organizationId: org.id, parentId: { not: null } } });
  await prisma.group.deleteMany({ where: { organizationId: org.id } });
  await prisma.user.deleteMany({ where: { organizationId: org.id } });
  await prisma.organization.delete({ where: { id: org.id } });
}

describeIntegration('Analysis profiles under a vehicle grant', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();

    orgId = (await prisma.organization.create({ data: { name: 'Access', slug: SLUG } })).id;
    userId = (
      await prisma.user.create({
        data: {
          email: 'profiles-access@integration.com',
          name: 'Driver',
          role: 'USER',
          organizationId: orgId,
        },
      })
    ).id;
    const group = (name: string, parentId?: string) =>
      prisma.group.create({ data: { name, organizationId: orgId, parentId } }).then((g) => g.id);
    grantedGroup = await group('North');
    childGroup = await group('North depot', grantedGroup);
    otherGroup = await group('South');
    const vehicle = (plate: string, groupId: string) =>
      prisma.vehicle
        .create({ data: { name: plate, plateNumber: plate, organizationId: orgId, groupId } })
        .then((v) => v.id);
    grantedVehicle = await vehicle('ACC-1', childGroup);
    otherVehicle = await vehicle('ACC-2', otherGroup);

    await prisma.userGroupGrant.create({
      data: { userId, groupId: grantedGroup, organizationId: orgId },
    });
    for (const groupId of [childGroup, otherGroup]) {
      await prisma.analysisProfile.create({
        data: { kind: 'TRIP', scope: 'GROUP', groupId, config: { speedThreshold: 9 } },
      });
    }
    for (const vehicleId of [grantedVehicle, otherVehicle]) {
      await prisma.analysisProfile.create({
        data: { kind: 'TRIP', scope: 'VEHICLE', vehicleId, config: { speedThreshold: 9 } },
      });
    }
  });

  afterAll(async () => {
    if (prisma) await cleanUp();
    await app?.close();
  });

  it('resolves the profile only for a vehicle the caller can access', async () => {
    expect(
      (await get(`/v1/analysis-profiles/resolved/${grantedVehicle}?kind=trip`)).statusCode
    ).toBe(200);
    expect((await get(`/v1/analysis-profiles/resolved/${otherVehicle}?kind=trip`)).statusCode).toBe(
      404
    );
    expect(
      (await get(`/v1/analysis-profiles/resolved/${otherVehicle}?kind=trip`, 'MANAGER')).statusCode
    ).toBe(200);
  });

  it('lists vehicle overrides only for vehicles within the grant', async () => {
    const vehicleRows = async (role: string) => {
      const res = await get('/v1/analysis-profiles?kind=trip', role);
      expect(res.statusCode, res.body).toBe(200);
      return res
        .json()
        .profiles.filter((p: { scope: string }) => p.scope === 'VEHICLE')
        .map((p: { vehicleId: string }) => p.vehicleId);
    };
    expect(await vehicleRows('USER')).toEqual([grantedVehicle]);
    expect((await vehicleRows('ADMIN')).sort()).toEqual([grantedVehicle, otherVehicle].sort());
  });

  it('lists group overrides only for groups within the grant, descendants included', async () => {
    const groupRows = async (role: string) => {
      const res = await get('/v1/analysis-profiles?kind=trip', role);
      expect(res.statusCode, res.body).toBe(200);
      return res
        .json()
        .profiles.filter((p: { scope: string }) => p.scope === 'GROUP')
        .map((p: { groupId: string }) => p.groupId);
    };
    expect(await groupRows('USER')).toEqual([childGroup]);
    expect((await groupRows('ADMIN')).sort()).toEqual([childGroup, otherGroup].sort());
  });

  it('explains a group or vehicle only within the grant, descendants included', async () => {
    const explain = (query: string, role?: string) =>
      get(`/v1/analysis-profiles/inheritance?kind=trip&${query}`, role).then((r) => r.statusCode);
    expect(await explain(`groupId=${grantedGroup}`)).toBe(200);
    expect(await explain(`groupId=${childGroup}`)).toBe(200);
    expect(await explain(`groupId=${otherGroup}`)).toBe(404);
    expect(await explain(`vehicleId=${otherVehicle}`)).toBe(404);
    expect(await explain(`groupId=${otherGroup}`, 'MANAGER')).toBe(200);
  });
});
