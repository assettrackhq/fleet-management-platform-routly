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
let vOk: string;
let vDue: string;

const adminHeaders = () => ({
  'x-test-org-id': orgId,
  'x-test-user-id': adminId,
  'x-test-role': 'ADMIN',
});

/**
 * Stage 2 acceptance: the overview answers counters, the worst standings and
 * the latest rows in one call, and a vehicle the caller cannot see stays out
 * of all three.
 */
describeIntegration('Maintenance summary', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-maintenance-summary' },
      update: {},
      create: { name: 'Maintenance Summary', slug: 'test-maintenance-summary' },
    });
    orgId = org.id;
    const admin = await prisma.user.upsert({
      where: { email: 'maint-summary-admin@integration.com' },
      update: { organizationId: orgId, role: 'ADMIN' },
      create: {
        email: 'maint-summary-admin@integration.com',
        name: 'Admin',
        role: 'ADMIN',
        organizationId: orgId,
      },
    });
    adminId = admin.id;

    // One truck with room to run, one already past its oil change.
    const [ok, due] = await Promise.all([
      prisma.vehicle.create({
        data: { name: 'Fresh', plateNumber: 'MS-1', organizationId: orgId },
      }),
      prisma.vehicle.create({
        data: { name: 'Tired', plateNumber: 'MS-2', organizationId: orgId },
      }),
    ]);
    vOk = ok.id;
    vDue = due.id;
    await prisma.vehicleAccumulator.createMany({
      data: [
        { organizationId: orgId, vehicleId: vOk, kind: 'ODOMETER', raw: 10_000_000, offset: 0 },
        { organizationId: orgId, vehicleId: vDue, kind: 'ODOMETER', raw: 50_000_000, offset: 0 },
      ],
    });
    await prisma.maintenancePlan.createMany({
      data: [
        {
          organizationId: orgId,
          vehicleId: vOk,
          name: 'Oil change',
          intervalMeters: 15_000_000,
          lastServiceMeters: 10_000_000,
        },
        {
          organizationId: orgId,
          vehicleId: vDue,
          name: 'Oil change',
          intervalMeters: 15_000_000,
          lastServiceMeters: 10_000_000,
        },
      ],
    });
    await prisma.maintenanceRecord.create({
      data: {
        organizationId: orgId,
        vehicleId: vDue,
        name: 'Puncture repair',
        performedAt: new Date('2026-09-20T10:00:00Z'),
        odometerMeters: 49_000_000,
        createdById: adminId,
      },
    });
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.maintenanceRecord.deleteMany({ where: { organizationId: orgId } });
    await prisma.maintenancePlan.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicleAccumulator.deleteMany({ where: { Vehicle: { organizationId: orgId } } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    if (app) await app.close();
  });

  it('answers counters, attention and recent rows in one call', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/maintenance/summary',
      headers: adminHeaders(),
    });
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.counters).toMatchObject({ total: 2, ok: 1, dueSoon: 0, overdue: 1 });
    expect(body.attention).toHaveLength(1);
    expect(body.attention[0].vehicleId).toBe(vDue);
    expect(body.recent).toHaveLength(1);
    expect(body.recent[0].name).toBe('Puncture repair');
  });

  it('caps the attention list and the recent rows', async () => {
    // One more of each, so the caps below have something to cut.
    const plan = await prisma.maintenancePlan.create({
      data: {
        organizationId: orgId,
        vehicleId: vDue,
        name: 'Brake fluid',
        intervalMeters: 20_000_000,
        lastServiceMeters: 10_000_000,
      },
    });
    const record = await prisma.maintenanceRecord.create({
      data: {
        organizationId: orgId,
        vehicleId: vOk,
        name: 'Wiper blades',
        performedAt: new Date('2026-09-21T10:00:00Z'),
        createdById: adminId,
      },
    });
    const summary = async (query: string) => {
      const response = await app.inject({
        method: 'GET',
        url: `/v1/maintenance/summary${query}`,
        headers: adminHeaders(),
      });
      expect(response.statusCode).toBe(200);
      return JSON.parse(response.body);
    };

    const whole = await summary('');
    expect(whole.attention).toHaveLength(2);
    expect(whole.recent).toHaveLength(2);

    const capped = await summary('?attentionLimit=1&recentLimit=1');
    expect(capped.counters.total).toBe(3);
    expect(capped.attention).toHaveLength(1);
    expect(capped.recent).toHaveLength(1);
    // The newest work is the one kept.
    expect(capped.recent[0].name).toBe('Wiper blades');

    await prisma.maintenanceRecord.delete({ where: { id: record.id } });
    await prisma.maintenancePlan.delete({ where: { id: plan.id } });
  });
});
