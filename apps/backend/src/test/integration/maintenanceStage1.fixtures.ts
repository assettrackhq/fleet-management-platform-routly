import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

export interface MaintenanceStage1Context {
  app: FastifyInstance;
  prisma: PrismaClient;
  orgId: string;
  otherOrgId: string;
  adminId: string;
  userId: string;
  v1: string;
  trailerId: string;
  recordId: string;
  planId: string;
  adminHeaders: () => Record<string, string>;
  userHeaders: () => Record<string, string>;
}

/** Registers the shared setup for one stage 1 part file; `key` keeps parts apart in the database. */
export function useMaintenanceStage1Fixture(key: string): MaintenanceStage1Context {
  const ctx = {} as MaintenanceStage1Context;
  ctx.adminHeaders = () => ({
    'x-test-org-id': ctx.orgId,
    'x-test-user-id': ctx.adminId,
    'x-test-role': 'ADMIN',
  });
  ctx.userHeaders = () => ({
    'x-test-org-id': ctx.orgId,
    'x-test-user-id': ctx.userId,
    'x-test-role': 'USER',
  });

  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    ctx.app = await buildApp({ logger: false });
    await ctx.app.ready();
    ctx.prisma = ctx.app.prisma;

    const org = await ctx.prisma.organization.upsert({
      where: { slug: `test-maintenance-stage-1-${key}` },
      update: {},
      create: { name: 'Maintenance 1', slug: `test-maintenance-stage-1-${key}` },
    });
    ctx.orgId = org.id;
    const other = await ctx.prisma.organization.upsert({
      where: { slug: `test-maintenance-stage-1-${key}-other` },
      update: {},
      create: { name: 'Maintenance 1 Other', slug: `test-maintenance-stage-1-${key}-other` },
    });
    ctx.otherOrgId = other.id;

    const admin = await ctx.prisma.user.upsert({
      where: { email: `maint1-admin-${key}@integration.com` },
      update: { organizationId: ctx.orgId, role: 'ADMIN' },
      create: {
        email: `maint1-admin-${key}@integration.com`,
        name: 'Admin',
        role: 'ADMIN',
        organizationId: ctx.orgId,
      },
    });
    ctx.adminId = admin.id;
    const user = await ctx.prisma.user.upsert({
      where: { email: `maint1-user-${key}@integration.com` },
      update: { organizationId: ctx.orgId, role: 'USER' },
      create: {
        email: `maint1-user-${key}@integration.com`,
        name: 'User',
        role: 'USER',
        organizationId: ctx.orgId,
      },
    });
    ctx.userId = user.id;

    const [veh1, trailer, otherVeh] = await Promise.all([
      ctx.prisma.vehicle.create({
        data: { name: 'Truck 1', plateNumber: 'M1-1', organizationId: ctx.orgId },
      }),
      ctx.prisma.vehicle.create({
        data: {
          name: 'Trailer',
          plateNumber: 'M1-T',
          organizationId: ctx.orgId,
          assetClass: 'UNPOWERED',
        },
      }),
      ctx.prisma.vehicle.create({
        data: { name: 'Foreign', plateNumber: 'M1-F', organizationId: ctx.otherOrgId },
      }),
    ]);
    ctx.v1 = veh1.id;
    ctx.trailerId = trailer.id;

    await ctx.prisma.userVehicleGrant.create({
      data: { userId: ctx.userId, vehicleId: ctx.v1, organizationId: ctx.orgId },
    });
    await ctx.prisma.vehicleAccumulator.create({
      data: {
        organizationId: ctx.orgId,
        vehicleId: ctx.v1,
        kind: 'ODOMETER',
        raw: 90_000_000,
        offset: 0,
      },
    });

    const plan = await ctx.prisma.maintenancePlan.create({
      data: {
        organizationId: ctx.orgId,
        vehicleId: ctx.v1,
        name: 'Oil change',
        intervalMeters: 10_000_000,
        // The creation snapshot: where the plan started counting.
        lastServiceMeters: 85_000_000,
        originMeters: 85_000_000,
      },
    });
    ctx.planId = plan.id;
    const record = await ctx.prisma.maintenanceRecord.create({
      data: {
        organizationId: ctx.orgId,
        vehicleId: ctx.v1,
        planId: plan.id,
        name: 'Oil change',
        performedAt: new Date('2026-09-01T10:00:00Z'),
        odometerMeters: 90_000_000,
        createdById: ctx.adminId,
      },
    });
    ctx.recordId = record.id;
    void otherVeh;
  });

  afterAll(async () => {
    if (!ctx.prisma) return;
    await ctx.prisma.maintenanceAttachment.deleteMany({ where: { organizationId: ctx.orgId } });
    await ctx.prisma.maintenanceRecordItem.deleteMany({
      where: { record: { organizationId: ctx.orgId } },
    });
    await ctx.prisma.maintenanceRecord.deleteMany({ where: { organizationId: ctx.orgId } });
    await ctx.prisma.maintenancePlan.deleteMany({ where: { organizationId: ctx.orgId } });
    await ctx.prisma.vehicleAccumulator.deleteMany({
      where: { Vehicle: { organizationId: ctx.orgId } },
    });
    await ctx.prisma.userVehicleGrant.deleteMany({ where: { organizationId: ctx.orgId } });
    await ctx.prisma.vehicle.deleteMany({
      where: { organizationId: { in: [ctx.orgId, ctx.otherOrgId] } },
    });
    await ctx.prisma.user.deleteMany({
      where: { organizationId: { in: [ctx.orgId, ctx.otherOrgId] } },
    });
    await ctx.prisma.organization.deleteMany({
      where: { id: { in: [ctx.orgId, ctx.otherOrgId] } },
    });
    if (ctx.app) await ctx.app.close();
  });

  return ctx;
}
