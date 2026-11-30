/**
 * Setup for the maintenance stage 5 test: an organisation, an admin and two
 * trucks. The suite is one file; this only keeps the seed apart from the cases.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll } from 'vitest';
import { tripRows } from '../tripRows.js';

interface Stage5State {
  app: FastifyInstance;
  prisma: PrismaClient;
  orgId: string;
  adminId: string;
  v1: string;
  v2: string;
}

export const stage5 = {} as Stage5State;

export const adminHeaders = () => ({
  'x-test-org-id': stage5.orgId,
  'x-test-user-id': stage5.adminId,
  'x-test-role': 'ADMIN',
});

export function maintenanceStage5Fixture() {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    const app = await buildApp({ logger: false });
    stage5.app = app;
    await app.ready();
    const { prisma } = app;
    stage5.prisma = prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-maintenance-stage-5' },
      update: {},
      create: { name: 'Maintenance 5', slug: 'test-maintenance-stage-5' },
    });
    const orgId = org.id;
    stage5.orgId = orgId;

    const admin = await prisma.user.upsert({
      where: { email: 'maint5-admin@integration.com' },
      update: { organizationId: orgId, role: 'ADMIN' },
      create: {
        email: 'maint5-admin@integration.com',
        name: 'Admin',
        role: 'ADMIN',
        organizationId: orgId,
      },
    });
    stage5.adminId = admin.id;

    const [veh1, veh2] = await Promise.all([
      prisma.vehicle.create({
        data: {
          name: 'Truck 1',
          plateNumber: 'M5-1',
          organizationId: orgId,
        },
      }),
      prisma.vehicle.create({
        data: { name: 'Truck 2', plateNumber: 'M5-2', organizationId: orgId },
      }),
    ]);
    stage5.v1 = veh1.id;
    stage5.v2 = veh2.id;
  });

  afterAll(async () => {
    const { app, prisma, orgId } = stage5;
    if (!prisma) return;
    await prisma.maintenanceRecordItem.deleteMany({ where: { record: { organizationId: orgId } } });
    await prisma.maintenanceRecord.deleteMany({ where: { organizationId: orgId } });
    await prisma.maintenancePlan.deleteMany({ where: { organizationId: orgId } });
    await prisma.maintenancePlanTemplate.deleteMany({ where: { organizationId: orgId } });
    await prisma.notification.deleteMany({ where: { User: { organizationId: orgId } } });
    await tripRows(prisma).deleteMany({ where: { Vehicle: { organizationId: orgId } } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    if (app) await app.close();
  });
}
