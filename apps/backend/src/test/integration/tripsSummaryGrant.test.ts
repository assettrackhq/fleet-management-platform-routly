import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tripRows } from '../tripRows.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let userId: string;
/** Granted to the user: A and B. Outside the grant: C. */
let aId: string;
let bId: string;
let cId: string;

const WINDOW = 'from=2026-10-01T00:00:00Z&to=2026-10-08T00:00:00Z';
const userHeaders = () => ({
  'x-test-org-id': orgId,
  'x-test-user-id': userId,
  'x-test-role': 'USER',
});

async function getJson<T>(url: string): Promise<T> {
  const response = await app.inject({ method: 'GET', url, headers: userHeaders() });
  expect(response.statusCode).toBe(200);
  return response.json() as T;
}

interface ListBody {
  data: Array<{ vehicleId: string; distance: number }>;
}
interface SummaryBody {
  totalTrips: number;
  totalDistance: number;
}

/** The logbook list and its footer summary for the same vehicle filter. */
async function listAndSummary(filter: string) {
  const list = await getJson<ListBody>(`/v1/trips?${WINDOW}&limit=100&${filter}`);
  const summary = await getJson<SummaryBody>(`/v1/trips/summary?${WINDOW}&${filter}`);
  const listDistance = list.data.reduce((sum, row) => sum + row.distance, 0);
  return { list, summary, listDistance };
}

/**
 * The trips summary scopes vehicles exactly like the trip list: `vehicleIds`
 * wins over `vehicleId`, and the vehicles it names are intersected with the
 * caller's grants.
 */
describeIntegration('Trips summary vehicle grant', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-trips-summary-grant' },
      update: {},
      create: { name: 'Trips Summary Grant', slug: 'test-trips-summary-grant' },
    });
    orgId = org.id;

    const make = (name: string, plateNumber: string) =>
      prisma.vehicle.create({ data: { name, plateNumber, organizationId: orgId } });
    aId = (await make('Grant A', 'SG-1')).id;
    bId = (await make('Grant B', 'SG-2')).id;
    cId = (await make('Outside C', 'SG-3')).id;

    const trip = (vehicleId: string, day: number, distance: number) => ({
      organizationId: orgId,
      vehicleId,
      startTime: new Date(`2026-10-0${day}T06:00:00Z`),
      endTime: new Date(`2026-10-0${day}T07:00:00Z`),
      distance,
      duration: 3600,
      maxSpeed: 80,
      avgSpeed: 40,
      tripType: 'BUSINESS' as const,
    });
    await tripRows(prisma).createMany({
      data: [trip(aId, 2, 10), trip(aId, 3, 20), trip(bId, 4, 40), trip(cId, 5, 1000)],
    });

    const user = await prisma.user.create({
      data: {
        email: 'scoped@trips-summary-grant.test',
        name: 'Scoped',
        organizationId: orgId,
        role: 'USER',
      },
    });
    userId = user.id;
    await prisma.userVehicleGrant.createMany({
      data: [
        { userId, vehicleId: aId, organizationId: orgId },
        { userId, vehicleId: bId, organizationId: orgId },
      ],
    });
  });

  afterAll(async () => {
    if (!prisma) return;
    const ids = [aId, bId, cId].filter(Boolean);
    await tripRows(prisma).deleteMany({ where: { vehicleId: { in: ids } } });
    await prisma.userVehicleGrant.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicle.deleteMany({ where: { id: { in: ids } } });
    if (userId) await prisma.user.delete({ where: { id: userId } });
    await prisma.organization.delete({ where: { id: orgId } });
    if (app) await app.close();
  });

  it('checks the grant against vehicleIds when both forms are sent', async () => {
    // vehicleId is outside the grant, but vehicleIds wins and is inside it.
    const { list, summary, listDistance } = await listAndSummary(
      `vehicleId=${cId}&vehicleIds=${aId},${bId}`
    );
    expect(list.data.length).toBe(3);
    expect(summary.totalTrips).toBe(list.data.length);
    expect(summary.totalDistance).toBe(listDistance);
    expect(summary.totalDistance).toBe(70);
  });

  it('intersects vehicleIds partly outside the grant, as the list does', async () => {
    const { list, summary, listDistance } = await listAndSummary(`vehicleIds=${bId},${cId}`);
    expect(list.data.map((row) => row.vehicleId)).toEqual([bId]);
    expect(summary.totalTrips).toBe(1);
    expect(summary.totalDistance).toBe(listDistance);
  });

  it('answers empty when vehicleIds is wholly outside the grant, whatever vehicleId says', async () => {
    const { list, summary } = await listAndSummary(`vehicleId=${aId}&vehicleIds=${cId}`);
    expect(list.data.length).toBe(0);
    expect(summary.totalTrips).toBe(0);
    expect(summary.totalDistance).toBe(0);
  });
});
