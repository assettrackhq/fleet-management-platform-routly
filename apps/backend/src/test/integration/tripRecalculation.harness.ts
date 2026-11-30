/**
 * Setup and helpers for the trip recalculation test: an organisation, an admin,
 * a vehicle with an installed tracker and a morning of telemetry. The suite is
 * one file because its cases build on the trips the one before left behind.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, expect } from 'vitest';
import { installed } from '../deviceRows.js';
import { tripRows } from '../tripRows.js';
import { morning, running } from './tripRecalculation.fixtures.js';

export const MIN = 60_000;
const DAY = new Date(
  Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()) -
    2 * 86_400_000
);
const at = (minutes: number) => new Date(DAY.getTime() + 8 * 60 * MIN + minutes * MIN);
const [FROM, TO] = [at(-60), at(180)];

interface RecalcState {
  app: FastifyInstance;
  prisma: PrismaClient;
  orgId: string;
  userId: string;
  vehicleId: string;
  ident: string;
}

export const recalc = {} as RecalcState;

async function settle(idleTimeoutMs: number) {
  const { app, orgId, userId, vehicleId } = recalc;
  const res = await app.inject({
    method: 'PUT' as const,
    url: '/v1/analysis-profiles',
    headers: { 'x-test-org-id': orgId, 'x-test-user-id': userId, 'x-test-role': 'ADMIN' },
    payload: {
      kind: 'trip',
      scope: 'VEHICLE',
      vehicleId,
      config: { detection: ['speed'], idleTimeoutMs },
    },
  });
  expect(res.statusCode).toBe(200);
}

export async function recalculate(idleTimeoutMs: number) {
  const { app, prisma, orgId, vehicleId } = recalc;
  await settle(idleTimeoutMs);
  const { TripRecalculation } = await import('../../services/trip-detection/recalculation.js');
  const status = await new TripRecalculation(app).run(orgId, running(vehicleId, FROM, TO));
  expect(status.error).toBeUndefined();
  expect(status.state).toBe('done');
  return tripRows(prisma).findMany({ where: { vehicleId }, orderBy: { startTime: 'asc' } });
}

export const notesOn = (tripId: string) =>
  recalc.prisma.recordNote.findMany({ where: { targetType: 'TRIP', targetId: tripId } });
export const expensesOn = (tripId: string) =>
  recalc.prisma.tripExpense.findMany({ where: { activityId: tripId } });
/** The trips as activities, oldest first, with the eco score their metrics carry. */
export const tripEnds = async () =>
  (
    await recalc.prisma.activity.findMany({
      where: { vehicleId: recalc.vehicleId, type: 'trip' },
      orderBy: { begin: 'asc' },
    })
  ).map((trip) => ({ id: trip.id, ecoScore: (trip.metrics as { ecoScore?: unknown }).ecoScore }));

export function tripRecalculationFixture() {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    const app = await buildApp({ logger: false });
    recalc.app = app;
    await app.ready();
    const { prisma } = app;
    recalc.prisma = prisma;
    const ident = `trip-recalc-itest-${Date.now()}`;
    recalc.ident = ident;
    const org = await prisma.organization.upsert({
      where: { slug: 'test-trip-recalc-integration' },
      update: {},
      create: { name: 'Trip Recalc Org', slug: 'test-trip-recalc-integration' },
    });
    const orgId = org.id;
    recalc.orgId = orgId;
    const user = await prisma.user.upsert({
      where: { email: 'test-trip-recalc@integration.com' },
      update: { organizationId: orgId },
      create: {
        email: 'test-trip-recalc@integration.com',
        name: 'Ann',
        role: 'ADMIN',
        organizationId: orgId,
      },
    });
    recalc.userId = user.id;
    const vehicle = await prisma.vehicle.create({
      data: {
        ...installed(orgId, { ident }),
        name: 'Truck',
        plateNumber: 'RECALC-1',
        organizationId: orgId,
      },
    });
    recalc.vehicleId = vehicle.id;
    await app.telemetry.insertBatch(morning(ident, at(0)));
  });

  afterAll(async () => {
    const { app, prisma, orgId, vehicleId, ident } = recalc;
    if (!prisma) return;
    await prisma.recordNote.deleteMany({ where: { organizationId: orgId } });
    await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
    await prisma.analysisProfile.deleteMany({ where: { vehicleId } });
    await prisma.event.deleteMany({ where: { vehicleId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    await prisma.telemetry.deleteMany({ where: { ident } });
    if (app) await app.close();
  });
}
