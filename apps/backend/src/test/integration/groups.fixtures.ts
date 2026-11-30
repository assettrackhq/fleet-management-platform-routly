import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe } from 'vitest';

// Set test environment before imports
process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

export interface GroupsContext {
  app: FastifyInstance;
  prisma: PrismaClient;
  testOrgId: string;
  testUserId: string;
  authHeaders: () => Record<string, string>;
}

/** Registers the shared setup for one groups part file; `key` keeps parts apart in the database. */
export function useGroupsFixture(key: string): GroupsContext {
  const ctx = {} as GroupsContext;
  // Helper to create authenticated request headers
  ctx.authHeaders = () => ({
    'x-test-org-id': ctx.testOrgId,
    'x-test-user-id': ctx.testUserId,
    'x-test-role': 'ADMIN',
  });

  beforeAll(async () => {
    // Import ctx.app after env is set
    const { buildApp } = await import('../../app.js');

    ctx.app = await buildApp({ logger: false });
    await ctx.app.ready();

    ctx.prisma = ctx.app.prisma;

    // Create test organization
    const org = await ctx.prisma.organization.upsert({
      where: { slug: `test-groups-integration-${key}` },
      update: {},
      create: {
        name: 'Test Groups Org',
        slug: `test-groups-integration-${key}`,
      },
    });
    ctx.testOrgId = org.id;

    // Create test user
    const user = await ctx.prisma.user.upsert({
      where: { email: `test-groups-${key}@integration.com` },
      update: { organizationId: ctx.testOrgId },
      create: {
        email: `test-groups-${key}@integration.com`,
        name: 'Test Groups User',
        role: 'ADMIN',
        organizationId: ctx.testOrgId,
      },
    });
    ctx.testUserId = user.id;
  });

  afterAll(async () => {
    if (!ctx.prisma) return;

    // Cleanup test data
    await ctx.prisma.vehicle.deleteMany({ where: { organizationId: ctx.testOrgId } });
    await ctx.prisma.group.deleteMany({ where: { organizationId: ctx.testOrgId } });
    await ctx.prisma.user.deleteMany({ where: { organizationId: ctx.testOrgId } });
    await ctx.prisma.organization.deleteMany({ where: { id: ctx.testOrgId } });

    if (ctx.app) {
      await ctx.app.close();
    }
  });

  beforeEach(async () => {
    if (!ctx.prisma) return;

    // Clean groups before each test
    await ctx.prisma.vehicle.updateMany({
      where: { organizationId: ctx.testOrgId },
      data: { groupId: null },
    });
    await ctx.prisma.group.deleteMany({ where: { organizationId: ctx.testOrgId } });
  });

  return ctx;
}
