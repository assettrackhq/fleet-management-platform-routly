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
let vehicleId: string;
let trailerId: string;

const adminHeaders = () => ({
  'x-test-org-id': orgId,
  'x-test-user-id': adminId,
  'x-test-role': 'ADMIN',
});

/**
 * Templates write plans the way the plan routes do: an applied plan carries
 * the creation snapshot beside its origin, and an interval a propagated
 * edit switches on starts counting now rather than from an origin nobody meant.
 * Applying twice plans each vehicle once, and an edit never gives a trailer an
 * engine-hours axis.
 */
describeIntegration('Maintenance templates', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-maintenance-templates' },
      update: {},
      create: { name: 'Maintenance templates', slug: 'test-maintenance-templates' },
    });
    orgId = org.id;
    const admin = await prisma.user.upsert({
      where: { email: 'mtpl-admin@integration.com' },
      update: { organizationId: orgId, role: 'ADMIN' },
      create: {
        email: 'mtpl-admin@integration.com',
        name: 'Admin',
        role: 'ADMIN',
        organizationId: orgId,
      },
    });
    adminId = admin.id;
    const vehicle = await prisma.vehicle.create({
      data: { name: 'Van', plateNumber: 'MT-1', organizationId: orgId },
    });
    vehicleId = vehicle.id;
    await prisma.vehicleAccumulator.create({
      data: { organizationId: orgId, vehicleId, kind: 'ODOMETER', raw: 120_000_000, offset: 0 },
    });
    const trailer = await prisma.vehicle.create({
      data: {
        name: 'Trailer',
        plateNumber: 'MT-2',
        organizationId: orgId,
        assetClass: 'UNPOWERED',
      },
    });
    trailerId = trailer.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.maintenancePlan.deleteMany({ where: { organizationId: orgId } });
    await prisma.maintenancePlanTemplate.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicleAccumulator.deleteMany({ where: { Vehicle: { organizationId: orgId } } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    if (app) await app.close();
  });

  it('snapshots the origin on apply and starts a propagated new axis now', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/v1/maintenance/templates',
      headers: adminHeaders(),
      payload: { name: 'Oil', intervalKm: 10_000 },
    });
    const template = JSON.parse(created.body);

    const applied = await app.inject({
      method: 'POST',
      url: `/v1/maintenance/templates/${template.id}/apply`,
      headers: adminHeaders(),
      payload: { vehicleIds: [vehicleId, vehicleId] },
    });
    expect(applied.statusCode).toBe(201);
    // Named twice, planned once.
    expect(JSON.parse(applied.body).created).toHaveLength(1);

    const plan = await prisma.maintenancePlan.findFirstOrThrow({
      where: { sourceTemplateId: template.id },
    });
    expect(plan.lastServiceMeters).toBe(120_000_000);
    expect(plan.originMeters).toBe(120_000_000);
    expect(plan.lastServiceAt).toBeNull();

    const before = Date.now();
    const patched = await app.inject({
      method: 'PATCH',
      url: `/v1/maintenance/templates/${template.id}`,
      headers: adminHeaders(),
      payload: { intervalDays: 365, propagate: true },
    });
    expect(patched.statusCode).toBe(200);

    const follower = await prisma.maintenancePlan.findUniqueOrThrow({ where: { id: plan.id } });
    expect(follower.intervalDays).toBe(365);
    expect(follower.lastServiceAt?.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(follower.originAt?.getTime()).toBe(follower.lastServiceAt?.getTime());
    expect(follower.lastServiceMeters).toBe(120_000_000);
  });

  it('skips vehicles that already follow the template', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/v1/maintenance/templates',
      headers: adminHeaders(),
      payload: { name: 'Brakes', intervalDays: 180 },
    });
    const template = JSON.parse(created.body);
    const apply = () =>
      app.inject({
        method: 'POST',
        url: `/v1/maintenance/templates/${template.id}/apply`,
        headers: adminHeaders(),
        payload: { vehicleIds: [vehicleId, trailerId] },
      });

    expect(JSON.parse((await apply()).body).created).toHaveLength(2);
    const again = JSON.parse((await apply()).body);
    expect(again.created).toHaveLength(0);
    expect(again.skipped.map((row: { vehicleId: string }) => row.vehicleId).sort()).toEqual(
      [vehicleId, trailerId].sort()
    );
    expect(await prisma.maintenancePlan.count({ where: { sourceTemplateId: template.id } })).toBe(
      2
    );

    // An engine-hours interval reaches the van, never the trailer.
    const patched = await app.inject({
      method: 'PATCH',
      url: `/v1/maintenance/templates/${template.id}`,
      headers: adminHeaders(),
      payload: { intervalHours: 500, propagate: true },
    });
    expect(patched.statusCode).toBe(200);
    const plans = await prisma.maintenancePlan.findMany({
      where: { sourceTemplateId: template.id },
    });
    const byVehicle = new Map(plans.map((plan) => [plan.vehicleId, plan]));
    expect(byVehicle.get(vehicleId)?.intervalSeconds).toBe(500 * 3600);
    expect(byVehicle.get(trailerId)?.intervalSeconds).toBeNull();
  });
});
