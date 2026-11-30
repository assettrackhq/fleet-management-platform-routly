/**
 * Setup for the driver override authorization test: two organisations, a granted
 * USER, one local and one foreign driver, and a trip that is also an activity.
 * The suite is one file (fixed slugs and e-mail); this keeps the seed apart.
 */

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { tripRows } from '../tripRows.js';

interface OverrideState {
  app: FastifyInstance;
  organizationId: string;
  foreignOrgId: string;
  vehicleId: string;
  userId: string;
  driverId: string;
  foreignDriverId: string;
  tripId: string;
  activityId: string;
}

export const ov = {} as OverrideState;

export const headers = (role: 'USER' | 'MANAGER') => ({
  'x-test-org-id': ov.organizationId,
  'x-test-user-id': ov.userId,
  'x-test-role': role,
});
export const url = (route: string) =>
  route === 'activity' ? `/v1/activities/${ov.activityId}` : `/v1/trips/${ov.tripId}${route}`;
export const readDriver = async (route: string) =>
  route === 'activity'
    ? (await ov.app.prisma.activity.findUniqueOrThrow({ where: { id: ov.activityId } })).driverId
    : (await tripRows(ov.app.prisma).findUniqueOrThrow({ where: { id: ov.tripId } })).driverId;

export function driverOverrideFixture() {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    const app = await buildApp({ logger: false });
    ov.app = app;
    await app.ready();
    const { prisma } = app;
    const organizationId = (
      await prisma.organization.create({
        data: { name: 'Override authorization', slug: 'test-driver-override-authorization' },
      })
    ).id;
    const foreignOrgId = (
      await prisma.organization.create({
        data: { name: 'Foreign overrides', slug: 'test-foreign-driver-override' },
      })
    ).id;
    const vehicleId = (
      await prisma.vehicle.create({
        data: { name: 'Granted truck', plateNumber: 'AUTH-332', organizationId },
      })
    ).id;
    const userId = (
      await prisma.user.create({
        data: { email: 'driver-overrides@test.routly', name: 'User', role: 'USER', organizationId },
      })
    ).id;
    await prisma.userVehicleGrant.create({ data: { userId, vehicleId, organizationId } });
    const driverId = (await prisma.driver.create({ data: { name: 'Local', organizationId } })).id;
    const foreignDriverId = (
      await prisma.driver.create({
        data: { name: 'Foreign', organizationId: foreignOrgId },
      })
    ).id;
    const begin = new Date('2026-10-01T10:00:00Z');
    const end = new Date('2026-10-01T11:00:00Z');
    const tripId = (
      await tripRows(prisma).create({
        data: {
          organizationId: organizationId,
          vehicleId,
          startTime: begin,
          endTime: end,
          distance: 20,
          duration: 3600,
          maxSpeed: 80,
          avgSpeed: 20,
        },
      })
    ).id;
    // A trip is an activity, with the trip's id.
    const activityId = tripId;
    Object.assign(ov, {
      organizationId,
      foreignOrgId,
      vehicleId,
      userId,
      driverId,
      foreignDriverId,
      tripId,
      activityId,
    });
  });

  beforeEach(async () => {
    const { app, organizationId, tripId, activityId } = ov;
    const { prisma } = app;
    await tripRows(prisma).update({
      where: { id: tripId },
      data: { organizationId: organizationId, driverId: null },
    });
    await prisma.activity.update({
      where: { id: activityId },
      data: { organizationId: organizationId, driverId: null },
    });
  });

  afterAll(async () => {
    const { app, organizationId, foreignOrgId, vehicleId, userId, driverId, foreignDriverId } = ov;
    const { prisma } = app;
    await prisma.activity.deleteMany({ where: { vehicleId } });
    await tripRows(prisma).deleteMany({ where: { vehicleId } });
    await prisma.userVehicleGrant.deleteMany({ where: { userId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.vehicle.deleteMany({ where: { id: vehicleId } });
    await prisma.driver.deleteMany({ where: { id: { in: [driverId, foreignDriverId] } } });
    await prisma.organization.deleteMany({ where: { id: { in: [organizationId, foreignOrgId] } } });
    await app.close();
  });
}
