import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

export interface AdminOrgCtx {
  app: FastifyInstance;
  prisma: PrismaClient;
  orgId: string;
  userId: string;
  headers: () => Record<string, string>;
}

interface AdminOrgOptions {
  slug: string;
  orgName: string;
  email: string;
  userName: string;
  /** Deletes the suite's rows; the harness then removes the user and the org. */
  cleanup: (prisma: PrismaClient, orgId: string) => Promise<void>;
  /** Runs before every test. */
  resetEach?: (prisma: PrismaClient, orgId: string) => Promise<void>;
  /** Runs once after the org and user exist. */
  seed?: (ctx: AdminOrgCtx) => Promise<void>;
}

/** One organisation with one ADMIN user, booted and torn down per test file. */
export function useAdminOrg(options: AdminOrgOptions): AdminOrgCtx {
  const ctx = {
    headers: () => ({
      'x-test-org-id': ctx.orgId,
      'x-test-user-id': ctx.userId,
      'x-test-role': 'ADMIN',
    }),
  } as unknown as AdminOrgCtx; // app, prisma and ids are filled in by beforeAll

  beforeAll(async () => {
    const { buildApp } = await import('../../../app.js');
    ctx.app = await buildApp({ logger: false });
    await ctx.app.ready();
    ctx.prisma = ctx.app.prisma;

    const org = await ctx.prisma.organization.upsert({
      where: { slug: options.slug },
      update: {},
      create: { name: options.orgName, slug: options.slug },
    });
    ctx.orgId = org.id;

    const user = await ctx.prisma.user.upsert({
      where: { email: options.email },
      update: { organizationId: ctx.orgId },
      create: {
        email: options.email,
        name: options.userName,
        role: 'ADMIN',
        organizationId: ctx.orgId,
      },
    });
    ctx.userId = user.id;
    await options.seed?.(ctx);
  });

  afterAll(async () => {
    if (!ctx.prisma) return;
    await options.cleanup(ctx.prisma, ctx.orgId);
    await ctx.prisma.user.deleteMany({ where: { organizationId: ctx.orgId } });
    await ctx.prisma.organization.deleteMany({ where: { id: ctx.orgId } });
    if (ctx.app) await ctx.app.close();
  });

  beforeEach(async () => {
    if (!ctx.prisma) return;
    await options.resetEach?.(ctx.prisma, ctx.orgId);
  });

  return ctx;
}
