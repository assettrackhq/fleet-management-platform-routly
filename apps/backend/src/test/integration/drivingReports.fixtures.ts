import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

export const T = (iso: string) => new Date(iso);

export interface DrivingReportsContext {
  app: FastifyInstance;
  prisma: PrismaClient;
  orgId: string;
  adminId: string;
  userId: string;
  vehicleId: string;
  driverId: string;
  adminHeaders: () => Record<string, string>;
  userHeaders: () => Record<string, string>;
}

/** Registers the shared setup for one driving-reports part file; `key` keeps parts apart in the database. */
export function useDrivingReportsFixture(key: string): DrivingReportsContext {
  const ctx = {} as DrivingReportsContext;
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
      where: { slug: `test-driving-reports-${key}` },
      update: {},
      create: { name: 'Driving Reports', slug: `test-driving-reports-${key}` },
    });
    ctx.orgId = org.id;

    const admin = await ctx.prisma.user.upsert({
      where: { email: `driving-reports-admin-${key}@integration.com` },
      update: { organizationId: ctx.orgId, role: 'ADMIN' },
      create: {
        email: `driving-reports-admin-${key}@integration.com`,
        name: 'Admin',
        role: 'ADMIN',
        organizationId: ctx.orgId,
      },
    });
    ctx.adminId = admin.id;
    const user = await ctx.prisma.user.upsert({
      where: { email: `driving-reports-user-${key}@integration.com` },
      update: { organizationId: ctx.orgId, role: 'USER' },
      create: {
        email: `driving-reports-user-${key}@integration.com`,
        name: 'User',
        role: 'USER',
        organizationId: ctx.orgId,
      },
    });
    ctx.userId = user.id;

    const vehicle = await ctx.prisma.vehicle.create({
      data: { name: 'Truck', plateNumber: 'DREP-1', organizationId: ctx.orgId },
    });
    const driver = await ctx.prisma.driver.create({
      data: { name: 'Anna', organizationId: ctx.orgId },
    });
    ctx.vehicleId = vehicle.id;
    ctx.driverId = driver.id;

    await ctx.prisma.activity.createMany({
      data: [
        {
          organizationId: vehicle.organizationId,
          vehicleId: vehicle.id,
          driverId: driver.id,
          type: 'trip',
          severity: 'LOW',
          begin: T('2026-03-01T10:00:00Z'),
          end: T('2026-03-01T11:00:00Z'),
          metrics: { distance: 100, duration: 3600 },
        },
        {
          organizationId: vehicle.organizationId,
          vehicleId: vehicle.id,
          driverId: driver.id,
          type: 'speeding',
          severity: 'HIGH',
          begin: T('2026-03-01T10:30:00Z'),
          end: T('2026-03-01T10:35:00Z'),
          metrics: { distance: 20, duration: 300, tier: 2, weight: 3, value: 25 },
        },
      ],
    });
  });

  afterAll(async () => {
    if (!ctx.prisma) return;
    await ctx.prisma.activity.deleteMany({ where: { Vehicle: { organizationId: ctx.orgId } } });
    await ctx.prisma.vehicle.deleteMany({ where: { organizationId: ctx.orgId } });
    await ctx.prisma.driver.deleteMany({ where: { organizationId: ctx.orgId } });
    await ctx.prisma.analysisProfile.deleteMany({ where: { organizationId: ctx.orgId } });
    await ctx.prisma.user.deleteMany({ where: { organizationId: ctx.orgId } });
    await ctx.prisma.organization.deleteMany({ where: { id: ctx.orgId } });
    if (ctx.app) await ctx.app.close();
  });

  return ctx;
}
