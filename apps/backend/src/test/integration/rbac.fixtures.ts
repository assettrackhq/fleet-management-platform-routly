import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach } from 'vitest';

export { describeIntegration } from './support/adminOrgHarness.js';

export interface RbacCtx {
  app: FastifyInstance;
  prisma: PrismaClient;
  orgId: string;
  adminUserId: string;
  restrictedUserId: string;
  vehicleA: string;
  vehicleB: string;
  vehicleC: string;
  adminHeaders: () => Record<string, string>;
  userHeaders: () => Record<string, string>;
}

/**
 * One org per part file (`test-rbac-<part>`), an ADMIN and a USER, and three
 * fresh vehicles before every test.
 */
export function useRbacOrg(part: string): RbacCtx {
  const ctx = {
    adminHeaders: () => ({
      'x-test-org-id': ctx.orgId,
      'x-test-user-id': ctx.adminUserId,
      'x-test-role': 'ADMIN',
    }),
    userHeaders: () => ({
      'x-test-org-id': ctx.orgId,
      'x-test-user-id': ctx.restrictedUserId,
      'x-test-role': 'USER',
    }),
  } as unknown as RbacCtx; // the rest is filled in by beforeAll / beforeEach

  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');

    ctx.app = await buildApp({ logger: false });
    await ctx.app.ready();

    ctx.prisma = ctx.app.prisma;

    const org = await ctx.prisma.organization.upsert({
      where: { slug: `test-rbac-${part}` },
      update: {},
      create: { name: `Test RBAC ${part} Org`, slug: `test-rbac-${part}` },
    });
    ctx.orgId = org.id;

    const admin = await ctx.prisma.user.upsert({
      where: { email: `rbac-${part}-admin@integration.com` },
      update: { organizationId: ctx.orgId, role: 'ADMIN' },
      create: {
        email: `rbac-${part}-admin@integration.com`,
        name: 'RBAC Admin',
        role: 'ADMIN',
        organizationId: ctx.orgId,
      },
    });
    ctx.adminUserId = admin.id;

    const user = await ctx.prisma.user.upsert({
      where: { email: `rbac-${part}-user@integration.com` },
      update: { organizationId: ctx.orgId, role: 'USER' },
      create: {
        email: `rbac-${part}-user@integration.com`,
        name: 'RBAC User',
        role: 'USER',
        organizationId: ctx.orgId,
      },
    });
    ctx.restrictedUserId = user.id;
  });

  afterAll(async () => {
    if (!ctx.prisma) return;
    const { prisma, orgId } = ctx;
    await prisma.event.deleteMany({ where: { Vehicle: { organizationId: orgId } } });
    await prisma.userVehicleGrant.deleteMany({ where: { organizationId: orgId } });
    await prisma.userGroupGrant.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.group.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    if (ctx.app) await ctx.app.close();
  });

  beforeEach(async () => {
    if (!ctx.prisma) return;
    const { prisma, orgId } = ctx;
    // Fresh state each test.
    await prisma.event.deleteMany({ where: { Vehicle: { organizationId: orgId } } });
    await prisma.userVehicleGrant.deleteMany({ where: { organizationId: orgId } });
    await prisma.userGroupGrant.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });

    const [a, b, c] = await Promise.all(
      ['A', 'B', 'C'].map((letter) =>
        prisma.vehicle.create({
          data: {
            name: `RBAC Vehicle ${letter}`,
            plateNumber: `RBAC-${letter}`,
            organizationId: orgId,
          },
        })
      )
    );
    ctx.vehicleA = a.id;
    ctx.vehicleB = b.id;
    ctx.vehicleC = c.id;
  });

  return ctx;
}
