import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

export const ids = (rows: Array<{ id: string }>) => rows.map((row) => row.id);

/** The parsed body is whatever `JSON.parse` yields, so the cases read it untyped. */
const makeGet = (ctx: { app: FastifyInstance; authHeaders: () => Record<string, string> }) =>
  async function get(url: string) {
    const response = await ctx.app.inject({ method: 'GET', url, headers: ctx.authHeaders() });
    return { status: response.statusCode, body: JSON.parse(response.body) };
  };

export interface FleetMultiStateContext {
  app: FastifyInstance;
  prisma: PrismaClient;
  testOrgId: string;
  testUserId: string;
  visitor: string;
  all: string[];
  authHeaders: () => Record<string, string>;
  get: ReturnType<typeof makeGet>;
}

/** Registers the shared setup for one multi-state part file; `key` keeps parts apart in the database. */
export function useFleetMultiStateFixture(key: string): FleetMultiStateContext {
  const ctx = {} as FleetMultiStateContext;
  ctx.authHeaders = () => ({
    'x-test-org-id': ctx.testOrgId,
    'x-test-user-id': ctx.testUserId,
    'x-test-role': 'ADMIN',
  });
  ctx.get = makeGet(ctx);

  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    ctx.app = await buildApp({ logger: false });
    await ctx.app.ready();
    ctx.prisma = ctx.app.prisma;

    const org = await ctx.prisma.organization.upsert({
      where: { slug: `test-multi-state-${key}` },
      update: {},
      create: { name: 'Test Multi State Org', slug: `test-multi-state-${key}` },
    });
    ctx.testOrgId = org.id;

    const user = await ctx.prisma.user.upsert({
      where: { email: `test-multi-state-${key}@integration.com` },
      update: { organizationId: ctx.testOrgId },
      create: {
        email: `test-multi-state-${key}@integration.com`,
        name: 'Test Multi State User',
        role: 'ADMIN',
        organizationId: ctx.testOrgId,
      },
    });
    ctx.testUserId = user.id;
  });

  afterAll(async () => {
    if (!ctx.prisma) return;
    await ctx.prisma.activity.deleteMany({ where: { Vehicle: { organizationId: ctx.testOrgId } } });
    await ctx.prisma.vehicle.deleteMany({ where: { organizationId: ctx.testOrgId } });
    await ctx.prisma.user.deleteMany({ where: { organizationId: ctx.testOrgId } });
    await ctx.prisma.organization.deleteMany({ where: { id: ctx.testOrgId } });
    if (ctx.app) await ctx.app.close();
  });

  beforeEach(async () => {
    await ctx.prisma.activity.deleteMany({ where: { Vehicle: { organizationId: ctx.testOrgId } } });
    await ctx.prisma.vehicle.deleteMany({ where: { organizationId: ctx.testOrgId } });
    await ctx.prisma.vehicle.createMany({
      data: [
        { name: 'Multi A', plateNumber: 'MSA', organizationId: ctx.testOrgId },
        { name: 'Multi B', plateNumber: 'MSB', organizationId: ctx.testOrgId },
        { name: 'Multi C', plateNumber: 'MSC', organizationId: ctx.testOrgId },
      ],
    });
    const rows = await ctx.prisma.vehicle.findMany({
      where: { organizationId: ctx.testOrgId },
      orderBy: { name: 'asc' },
      select: { id: true },
    });
    ctx.all = ids(rows);
    ctx.visitor = ctx.all[1] as string;
    await ctx.prisma.activity.create({
      data: {
        organizationId: ctx.testOrgId,
        vehicleId: ctx.visitor,
        type: 'geofence-visit',
        begin: new Date(),
      },
    });
  });

  return ctx;
}
