import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe } from 'vitest';

// Set test environment before imports
process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

export interface FleetActiveStatesContext {
  app: FastifyInstance;
  prisma: PrismaClient;
  testOrgId: string;
  testUserId: string;
  authHeaders: () => Record<string, string>;
  vehicleIds: () => Promise<[string, string]>;
}

/** Registers the shared setup for one active-states part file; `key` keeps parts apart in the database. */
export function useFleetActiveStatesFixture(key: string): FleetActiveStatesContext {
  const ctx = {} as FleetActiveStatesContext;
  ctx.authHeaders = () => ({
    'x-test-org-id': ctx.testOrgId,
    'x-test-user-id': ctx.testUserId,
    'x-test-role': 'ADMIN',
  });
  ctx.vehicleIds = async () => {
    const rows = await ctx.prisma.vehicle.findMany({
      where: { organizationId: ctx.testOrgId },
      orderBy: { name: 'asc' },
      select: { id: true },
    });
    return [rows[0].id, rows[1].id];
  };

  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');

    ctx.app = await buildApp({ logger: false });
    await ctx.app.ready();

    ctx.prisma = ctx.app.prisma;

    const org = await ctx.prisma.organization.upsert({
      where: { slug: `test-active-states-${key}` },
      update: {},
      create: { name: 'Test Active States Org', slug: `test-active-states-${key}` },
    });
    ctx.testOrgId = org.id;

    const user = await ctx.prisma.user.upsert({
      where: { email: `test-states-${key}@integration.com` },
      update: { organizationId: ctx.testOrgId },
      create: {
        email: `test-states-${key}@integration.com`,
        name: 'Test States User',
        role: 'ADMIN',
        organizationId: ctx.testOrgId,
      },
    });
    ctx.testUserId = user.id;
  });

  afterAll(async () => {
    if (!ctx.prisma) return;
    await ctx.prisma.activity.deleteMany({
      where: { Vehicle: { organizationId: ctx.testOrgId } },
    });
    await ctx.prisma.vehicle.deleteMany({ where: { organizationId: ctx.testOrgId } });
    await ctx.prisma.user.deleteMany({ where: { organizationId: ctx.testOrgId } });
    await ctx.prisma.organization.deleteMany({ where: { id: ctx.testOrgId } });
    if (ctx.app) await ctx.app.close();
  });

  beforeEach(async () => {
    if (!ctx.prisma) return;
    await ctx.prisma.activity.deleteMany({ where: { Vehicle: { organizationId: ctx.testOrgId } } });
    await ctx.prisma.vehicle.deleteMany({ where: { organizationId: ctx.testOrgId } });
    await ctx.prisma.vehicle.createMany({
      data: [
        { name: 'State Van A', plateNumber: 'STA', organizationId: ctx.testOrgId },
        { name: 'State Van B', plateNumber: 'STB', organizationId: ctx.testOrgId },
      ],
    });
  });

  return ctx;
}
