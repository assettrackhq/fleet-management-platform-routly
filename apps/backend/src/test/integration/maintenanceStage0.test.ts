import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let adminId: string;
let userId: string;
let v1: string;
let v2: string;

const adminHeaders = () => ({
  'x-test-org-id': orgId,
  'x-test-user-id': adminId,
  'x-test-role': 'ADMIN',
});
const userHeaders = () => ({
  'x-test-org-id': orgId,
  'x-test-user-id': userId,
  'x-test-role': 'USER',
});

/**
 * Stage 0 acceptance: access is enforced in the query (so `meta.total` is
 * what the caller may see, not what exists), and a new plan starts from the
 * vehicle's current odometer rather than from zero.
 */
describeIntegration('Maintenance stage 0', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-maintenance-stage-0' },
      update: {},
      create: { name: 'Maintenance 0', slug: 'test-maintenance-stage-0' },
    });
    orgId = org.id;

    const admin = await prisma.user.upsert({
      where: { email: 'maint0-admin@integration.com' },
      update: { organizationId: orgId, role: 'ADMIN' },
      create: {
        email: 'maint0-admin@integration.com',
        name: 'Admin',
        role: 'ADMIN',
        organizationId: orgId,
      },
    });
    adminId = admin.id;
    const user = await prisma.user.upsert({
      where: { email: 'maint0-user@integration.com' },
      update: { organizationId: orgId, role: 'USER' },
      create: {
        email: 'maint0-user@integration.com',
        name: 'User',
        role: 'USER',
        organizationId: orgId,
      },
    });
    userId = user.id;

    const [veh1, veh2] = await Promise.all([
      prisma.vehicle.create({
        data: { name: 'Truck 1', plateNumber: 'M0-1', organizationId: orgId },
      }),
      prisma.vehicle.create({
        data: { name: 'Truck 2', plateNumber: 'M0-2', organizationId: orgId },
      }),
    ]);
    v1 = veh1.id;
    v2 = veh2.id;

    await prisma.vehicleAccumulator.create({
      data: { organizationId: orgId, vehicleId: v1, kind: 'ODOMETER', raw: 90_000_000, offset: 0 },
    });
    await prisma.userVehicleGrant.create({
      data: { userId, vehicleId: v1, organizationId: orgId },
    });

    await prisma.maintenanceRecord.createMany({
      data: [
        {
          organizationId: orgId,
          vehicleId: v1,
          name: 'Oil change',
          performedAt: new Date('2026-09-01T10:00:00Z'),
          odometerMeters: 89_000_000,
          createdById: adminId,
        },
        {
          organizationId: orgId,
          vehicleId: v2,
          name: 'Brake pads',
          performedAt: new Date('2026-09-02T10:00:00Z'),
          odometerMeters: 40_000_000,
          createdById: adminId,
        },
      ],
    });
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.maintenanceRecord.deleteMany({ where: { organizationId: orgId } });
    await prisma.maintenancePlan.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicleAccumulator.deleteMany({ where: { Vehicle: { organizationId: orgId } } });
    await prisma.userVehicleGrant.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    if (app) await app.close();
  });

  it('lists only the records the caller may see', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/maintenance/records',
      headers: userHeaders(),
    });
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.data).toHaveLength(1);
    expect(body.data[0].vehicleId).toBe(v1);
    expect(body.nextCursor).toBeNull();
  });

  it('snapshots the current odometer into a new plan', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/maintenance/plans',
      headers: adminHeaders(),
      payload: { vehicleId: v1, name: 'Oil change', intervalKm: 10_000 },
    });
    expect(response.statusCode).toBe(201);
    expect(JSON.parse(response.body).lastServiceKm).toBe(90_000);
  });

  it('answers 404 for a record that is not there', async () => {
    // Grant-based hiding on write paths is the records suite's subject; the
    // read-path hiding above is what this one covers.
    const gone = await prisma.maintenanceRecord.create({
      data: {
        organizationId: orgId,
        vehicleId: v1,
        name: 'Gone',
        performedAt: new Date('2026-09-03T10:00:00Z'),
        createdById: adminId,
      },
    });
    await prisma.maintenanceRecord.delete({ where: { id: gone.id } });
    const response = await app.inject({
      method: 'DELETE',
      url: `/v1/maintenance/records/${gone.id}`,
      headers: adminHeaders(),
    });
    expect(response.statusCode).toBe(404);
  });
});
