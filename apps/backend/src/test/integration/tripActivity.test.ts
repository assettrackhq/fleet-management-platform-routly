import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createTrip,
  createTripsSkippingDuplicates,
  updateTrip,
} from '../../services/trip-detection/tripActivity.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let vehicleId: string;
let tripId: string;

const START = new Date('2026-09-01T10:00:00Z');
const END = new Date('2026-09-01T11:00:00Z');
const headers = () => ({ 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' });

const FACTS = {
  startTime: START,
  endTime: END,
  distance: 42.5,
  duration: 3600,
  maxSpeed: 88,
  avgSpeed: 42,
  fuelUsed: 7.5,
  startLat: 59.3,
  startLon: 18.1,
  endLat: 59.4,
  endLon: 18.2,
};

/** A trip is an `activity` plus a `trip_detail`; this is the store that writes both (#488). */
describeIntegration('Trip store', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-trip-activity' },
      update: {},
      create: { name: 'Trip Activity', slug: 'test-trip-activity' },
    });
    orgId = org.id;
    vehicleId = (
      await prisma.vehicle.create({
        data: { name: 'Truck', plateNumber: 'TA-1', organizationId: orgId },
      })
    ).id;
    tripId = await prisma.$transaction((tx) =>
      createTrip(tx, { organizationId: orgId, vehicleId, ...FACTS, ecoScore: 70 })
    );
  });

  afterAll(async () => {
    await prisma.activity.deleteMany({ where: { vehicleId } });
    await prisma.event.deleteMany({ where: { vehicleId } });
    await prisma.vehicle.deleteMany({ where: { id: vehicleId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    await app.close();
  });

  it('writes the calculator facts as columns and the eco score into metrics', async () => {
    const activity = await prisma.activity.findUniqueOrThrow({ where: { id: tripId } });
    expect(activity).toMatchObject({
      type: 'trip',
      begin: START,
      end: END,
      distanceM: 42500,
      durationS: 3600,
      maxSpeedKmh: 88,
      fuelUsedL: 7.5,
      startLat: 59.3,
      endLon: 18.2,
    });
    expect(activity.metrics).toMatchObject({ distance: 42.5, avgSpeed: 42, ecoScore: 70 });
    expect(
      await prisma.tripDetail.findUniqueOrThrow({ where: { activityId: tripId } })
    ).toMatchObject({ organizationId: orgId, tripType: 'UNCLASSIFIED', tags: [] });
  });

  it('carries an edit into trip_detail through the route', async () => {
    const response = await app.inject({
      method: 'PATCH',
      url: `/v1/trips/${tripId}`,
      headers: headers(),
      payload: { tripType: 'BUSINESS', tripCategory: 'visit' },
    });
    expect(response.statusCode).toBe(200);
    expect(
      await prisma.tripDetail.findUniqueOrThrow({ where: { activityId: tripId } })
    ).toMatchObject({ tripType: 'BUSINESS', tripCategory: 'visit' });
  });

  it('rewrites measurements without touching what a person said', async () => {
    await prisma.$transaction((tx) => updateTrip(tx, tripId, { distance: 50, endLat: 59.5 }));
    const activity = await prisma.activity.findUniqueOrThrow({ where: { id: tripId } });
    expect(activity).toMatchObject({ distanceM: 50000, endLat: 59.5 });
    expect(activity.metrics).toMatchObject({ distance: 50, ecoScore: 70 });
    expect(
      await prisma.tripDetail.findUniqueOrThrow({ where: { activityId: tripId } })
    ).toMatchObject({ tripType: 'BUSINESS' });
  });

  it('skips a trip that was already written', async () => {
    const written = await prisma.$transaction((tx) =>
      createTripsSkippingDuplicates(tx, [{ organizationId: orgId, vehicleId, ...FACTS }])
    );
    expect(written).toEqual([]);
    expect(await prisma.activity.count({ where: { vehicleId, type: 'trip' } })).toBe(1);
  });

  it('replaces the eco score when a recalculation scores the trip again, and clears it when it cannot', async () => {
    await prisma.$transaction((tx) =>
      updateTrip(tx, tripId, { ecoScore: 81, ecoBreakdown: { harshBraking: 2 } })
    );
    const scored = await prisma.activity.findUniqueOrThrow({ where: { id: tripId } });
    expect(scored.metrics).toMatchObject({ ecoScore: 81, ecoBreakdown: { harshBraking: 2 } });

    await prisma.$transaction((tx) => updateTrip(tx, tripId, { ecoScore: null }));
    const cleared = await prisma.activity.findUniqueOrThrow({ where: { id: tripId } });
    expect((cleared.metrics as Record<string, unknown>).ecoScore).toBeNull();
  });
});
