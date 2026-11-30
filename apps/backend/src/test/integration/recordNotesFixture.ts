import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { tripRows } from '../tripRows.js';
import { deleteRecordNotesData, seedForeignRows } from './recordNotesForeign.js';

export let app: FastifyInstance;
export let prisma: PrismaClient;
export let orgId: string;
let otherOrgId: string;
export let aliceId: string;
export let bobId: string;
export let vehicleId: string;
export let tripId: string;
export let activityId: string;
export let driverId: string;
export let eventId: string;
export let maintenanceId: string;
export let foreignTripId: string;
export let foreignActivityId: string;
export let foreignEventId: string;
export let foreignMaintenanceId: string;
export let foreignVehicleId: string;
export let foreignDriverId: string;

export function as(userId: string, role = 'ADMIN', org: string = orgId) {
  return {
    authorization: `Bearer record-notes-${userId}`,
    'x-test-org-id': org,
    'x-test-user-id': userId,
    'x-test-role': role,
  };
}

export async function waitForAudit(action: string, targetId: string) {
  let row = null;
  for (let i = 0; i < 20 && !row; i++) {
    row = await prisma.auditLog.findFirst({ where: { action, targetId, organizationId: orgId } });
    if (!row) await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return row;
}

export function recordNotesFixture() {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-record-notes' },
      update: {},
      create: { name: 'Record Notes', slug: 'test-record-notes' },
    });
    orgId = org.id;
    const other = await prisma.organization.upsert({
      where: { slug: 'test-record-notes-other' },
      update: {},
      create: { name: 'Record Notes Other', slug: 'test-record-notes-other' },
    });
    otherOrgId = other.id;

    const alice = await prisma.user.create({
      data: { email: 'alice-notes@test.com', name: 'Alice', role: 'ADMIN', organizationId: orgId },
    });
    aliceId = alice.id;
    const bob = await prisma.user.create({
      data: { email: 'bob-notes@test.com', name: 'Bob', role: 'USER', organizationId: orgId },
    });
    bobId = bob.id;

    const vehicle = await prisma.vehicle.create({
      data: { name: 'Notes truck', plateNumber: 'NT-1', organizationId: orgId },
    });
    vehicleId = vehicle.id;
    await prisma.userVehicleGrant.create({
      data: { userId: bobId, vehicleId, organizationId: orgId },
    });
    const driver = await prisma.driver.create({ data: { name: 'Nora', organizationId: orgId } });
    driverId = driver.id;

    const trip = await tripRows(prisma).create({
      data: {
        organizationId: orgId,
        vehicleId,
        startTime: new Date('2026-10-06T06:00:00Z'),
        endTime: new Date('2026-10-06T08:00:00Z'),
        distance: 120,
        duration: 7200,
        maxSpeed: 90,
        avgSpeed: 60,
      },
    });
    tripId = trip.id;

    const activity = await prisma.activity.create({
      data: {
        organizationId: orgId,
        vehicleId,
        // Not a trip: a trip's activity is the trip's own, written with it.
        type: 'speeding',
        begin: new Date('2026-10-06T06:00:00Z'),
      },
    });
    activityId = activity.id;

    const event = await prisma.event.create({
      data: {
        organizationId: orgId,
        vehicleId,
        type: 'FUEL_FILL',
        timestamp: new Date('2026-10-06T07:00:00Z'),
      },
    });
    eventId = event.id;
    const maintenance = await prisma.maintenanceRecord.create({
      data: {
        organizationId: orgId,
        vehicleId,
        name: 'Oil change',
        performedAt: new Date('2026-10-06T09:00:00Z'),
      },
    });
    maintenanceId = maintenance.id;

    const foreign = await seedForeignRows(prisma, otherOrgId);
    foreignVehicleId = foreign.foreignVehicleId;
    foreignDriverId = foreign.foreignDriverId;
    foreignActivityId = foreign.foreignActivityId;
    foreignEventId = foreign.foreignEventId;
    foreignMaintenanceId = foreign.foreignMaintenanceId;
    foreignTripId = foreign.foreignTripId;
  });

  afterAll(async () => {
    if (!prisma) return;
    await deleteRecordNotesData(prisma, [orgId, otherOrgId]);
    if (app) await app.close();
  });

  beforeEach(async () => {
    if (!prisma) return;
    await prisma.recordNote.deleteMany({ where: { organizationId: orgId } });
    await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
    // Every audit test starts from the same trip, so the field diffs assert
    // against known befores rather than the previous test's afters.
    await tripRows(prisma).update({
      where: { id: tripId },
      data: { organizationId: orgId, tripType: 'UNCLASSIFIED', tripCategory: null, driverId: null },
    });
    await prisma.activity.update({
      where: { id: activityId },
      data: { organizationId: orgId, category: null, comment: null },
    });
  });
}
