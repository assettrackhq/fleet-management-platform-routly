import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll } from 'vitest';
import { tripRows } from '../tripRows.js';
import { type DrivingSeed, seedDriving } from './support/drivingSeed.js';

export { describeIntegration } from './support/adminOrgHarness.js';

export interface DrivingCtx extends DrivingSeed {
  app: FastifyInstance;
  prisma: PrismaClient;
  adminHeaders: () => Record<string, string>;
  userHeaders: () => Record<string, string>;
  get: (
    url: string,
    headers: Record<string, string>
  ) => Promise<{ status: number; body: ReturnType<typeof JSON.parse> }>;
}

/** One org per part file (`test-driving-<part>`), seeded with the same hand-computed rows. */
export function useDrivingOrg(part: string): DrivingCtx {
  const ctx = {
    adminHeaders: () => ({
      'x-test-org-id': ctx.orgId,
      'x-test-user-id': ctx.adminId,
      'x-test-role': 'ADMIN',
    }),
    userHeaders: () => ({
      'x-test-org-id': ctx.orgId,
      'x-test-user-id': ctx.userId,
      'x-test-role': 'USER',
    }),
    get: (url: string, headers: Record<string, string>) =>
      ctx.app
        .inject({ method: 'GET', url, headers })
        .then((r) => ({ status: r.statusCode, body: JSON.parse(r.body) })),
  } as unknown as DrivingCtx; // the app, prisma and seeded ids are filled in by beforeAll

  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    ctx.app = await buildApp({ logger: false });
    await ctx.app.ready();
    ctx.prisma = ctx.app.prisma;
    Object.assign(ctx, await seedDriving(ctx.prisma, part));
  });

  afterAll(async () => {
    if (!ctx.prisma) return;
    const { prisma, orgId, v1, v2 } = ctx;
    await prisma.activity.deleteMany({ where: { vehicleId: { in: [v1, v2] } } });
    await tripRows(prisma).deleteMany({ where: { vehicleId: { in: [v1, v2] } } });
    await prisma.userVehicleGrant.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.driver.deleteMany({ where: { organizationId: orgId } });
    await prisma.analysisProfile.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    if (ctx.app) await ctx.app.close();
  });

  return ctx;
}
