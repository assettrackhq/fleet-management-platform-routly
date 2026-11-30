/**
 * Shared setup for the configuration table tests: two organisations, a user, a
 * group, two vehicles, a zone and a system event type. Each part passes its own
 * slug, so parts never share or delete each other's rows.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll } from 'vitest';
import { systemEventTypeId } from './eventTypeFixture.js';

interface ConfigState {
  app: FastifyInstance;
  prisma: PrismaClient;
  orgId: string;
  otherOrgId: string;
  userId: string;
  truckId: string;
  vanId: string;
  groupId: string;
  zoneId: string;
  eventTypeId: string;
}

export const config = {} as ConfigState;

export const headers = () => ({
  'x-test-org-id': config.orgId,
  'x-test-user-id': config.userId,
  'x-test-role': 'ADMIN',
});

export function configTablesFixture(slug: string) {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    const app = await buildApp({ logger: false });
    config.app = app;
    await app.ready();
    const { prisma } = app;
    config.prisma = prisma;

    const org = await prisma.organization.upsert({
      where: { slug },
      update: {},
      create: { name: 'Config Tables', slug },
    });
    const orgId = org.id;
    config.orgId = orgId;
    config.otherOrgId = (
      await prisma.organization.upsert({
        where: { slug: `${slug}-other` },
        update: {},
        create: { name: 'Config Tables Other', slug: `${slug}-other` },
      })
    ).id;
    const email = `${slug}@integration.com`;
    config.userId = (
      await prisma.user.upsert({
        where: { email },
        update: { organizationId: orgId },
        create: { email, name: 'Cora', role: 'ADMIN', organizationId: orgId },
      })
    ).id;
    config.groupId = (
      await prisma.group.create({ data: { name: 'North', organizationId: orgId } })
    ).id;
    config.truckId = (
      await prisma.vehicle.create({
        data: { name: 'Truck', plateNumber: 'CT-1', organizationId: orgId },
      })
    ).id;
    config.vanId = (
      await prisma.vehicle.create({
        data: { name: 'Van', plateNumber: 'CT-2', organizationId: orgId },
      })
    ).id;
    config.zoneId = (
      await prisma.geofence.create({
        data: {
          name: 'Depot',
          organizationId: orgId,
          type: 'CIRCLE',
          centerLat: 59,
          centerLon: 18,
          radius: 300,
          applyToAll: false,
        },
      })
    ).id;
    config.eventTypeId = await systemEventTypeId(prisma, 'speeding');
  });

  afterAll(async () => {
    const { app, prisma, orgId, otherOrgId } = config;
    if (!prisma) return;
    await prisma.eventAction.deleteMany({ where: { organizationId: orgId } });
    await prisma.geofence.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.group.deleteMany({ where: { organizationId: orgId } });
    await prisma.orgSetting.deleteMany({ where: { organizationId: { in: [orgId, otherOrgId] } } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: { in: [orgId, otherOrgId] } } });
    if (app) await app.close();
  });
}
