/**
 * Setup for the fleet stream rows and audience test: two organisations with a
 * vehicle each and a USER in the first. The suite is one file (fixed slugs and
 * e-mail, cleaned up before it starts); this keeps the seed apart from the cases.
 */

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll } from 'vitest';
import { closeFleetStreamBus } from '../../services/fleetStream/bus.js';

const SLUGS = ['test-stream-a', 'test-stream-b'];
const USER_EMAIL = 'granted@stream.test';

interface StreamState {
  app: FastifyInstance;
  orgAId: string;
  orgBId: string;
  vehicleAId: string;
  vehicleBId: string;
  userId: string;
}

export const stream = {} as StreamState;

async function cleanUp() {
  const { prisma } = stream.app;
  const orgs = await prisma.organization.findMany({ where: { slug: { in: SLUGS } } });
  const ids = orgs.map((org) => org.id);
  await prisma.userVehicleGrant.deleteMany({ where: { organizationId: { in: ids } } });
  await prisma.apiKey.deleteMany({ where: { organizationId: { in: ids } } });
  await prisma.user.deleteMany({ where: { email: USER_EMAIL } });
  await prisma.vehicle.deleteMany({ where: { organizationId: { in: ids } } });
  await prisma.organization.deleteMany({ where: { id: { in: ids } } });
}

export function fleetStreamFixture() {
  beforeAll(async () => {
    await closeFleetStreamBus();
    const { buildApp } = await import('../../app.js');
    const app = await buildApp({ logger: false });
    stream.app = app;
    await app.ready();
    const { prisma } = app;
    await cleanUp();

    const [orgA, orgB] = await Promise.all(
      SLUGS.map((slug) => prisma.organization.create({ data: { name: slug, slug } }))
    );
    const orgAId = orgA.id;
    const orgBId = orgB.id;

    const [vehicleA, vehicleB] = await Promise.all([
      prisma.vehicle.create({
        data: { name: 'Stream A', plateNumber: 'ST-A', organizationId: orgAId },
      }),
      prisma.vehicle.create({
        data: { name: 'Stream B', plateNumber: 'ST-B', organizationId: orgBId },
      }),
    ]);
    const vehicleAId = vehicleA.id;
    const vehicleBId = vehicleB.id;

    const user = await prisma.user.create({
      data: { email: USER_EMAIL, name: 'Granted', role: 'USER', organizationId: orgAId },
    });
    const userId = user.id;
    Object.assign(stream, { orgAId, orgBId, vehicleAId, vehicleBId, userId });
  });

  afterAll(async () => {
    if (!stream.app) return;
    await cleanUp();
    await stream.app.close();
  });
}
