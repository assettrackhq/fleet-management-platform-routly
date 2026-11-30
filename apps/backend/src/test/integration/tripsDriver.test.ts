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
let vehicleId: string;
let otherVehicleId: string;
let tripId: string;
let annaId: string;
let borisId: string;

const T = (iso: string) => new Date(iso);
const headers = () => ({ 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' });

/**
 * A manual driver correction reattributes the whole interval.
 *
 * The trip row, its trip Activity and every violation Activity of the
 * vehicle inside the trip window move to the new driver in one transaction —
 * otherwise the score keeps charging whoever was recorded at ingest. Rows
 * outside the window, and other vehicles' rows inside it, stay put.
 */
describeIntegration('Trip driver override moves Activity rows', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-trip-driver' },
      update: {},
      create: { name: 'Trip Driver', slug: 'test-trip-driver' },
    });
    orgId = org.id;

    const vehicle = await prisma.vehicle.create({
      data: { name: 'Truck', plateNumber: 'TD-1', organizationId: orgId },
    });
    vehicleId = vehicle.id;
    const other = await prisma.vehicle.create({
      data: { name: 'Van', plateNumber: 'TD-2', organizationId: orgId },
    });
    otherVehicleId = other.id;

    const anna = await prisma.driver.create({ data: { name: 'Anna', organizationId: orgId } });
    annaId = anna.id;
    const boris = await prisma.driver.create({ data: { name: 'Boris', organizationId: orgId } });
    borisId = boris.id;

    const trip = await tripRows(prisma).create({
      data: {
        organizationId: orgId,
        vehicleId,
        driverId: annaId,
        startTime: T('2026-08-26T10:00:00Z'),
        endTime: T('2026-08-26T11:00:00Z'),
        distance: 50,
        duration: 3600,
        maxSpeed: 90,
        avgSpeed: 50,
        tripType: 'BUSINESS',
      },
    });
    tripId = trip.id;

    await prisma.activity.createMany({
      data: [
        // A violation inside the trip window.
        {
          organizationId: orgId,
          vehicleId,
          driverId: annaId,
          type: 'speeding',
          severity: 'MEDIUM',
          begin: T('2026-08-26T10:20:00Z'),
          end: T('2026-08-26T10:25:00Z'),
        },
        // Same vehicle, outside the window: stays with Anna.
        {
          organizationId: orgId,
          vehicleId,
          driverId: annaId,
          type: 'speeding',
          severity: 'LOW',
          begin: T('2026-08-26T08:00:00Z'),
          end: T('2026-08-26T08:05:00Z'),
        },
        // Same window, other vehicle: stays with Anna.
        {
          organizationId: orgId,
          vehicleId: otherVehicleId,
          driverId: annaId,
          type: 'speeding',
          severity: 'LOW',
          begin: T('2026-08-26T10:30:00Z'),
          end: T('2026-08-26T10:35:00Z'),
        },
      ],
    });
  });

  afterAll(async () => {
    await prisma.activity.deleteMany({ where: { vehicleId: { in: [vehicleId, otherVehicleId] } } });
    await tripRows(prisma).deleteMany({ where: { id: tripId } });
    await prisma.vehicle.deleteMany({ where: { id: { in: [vehicleId, otherVehicleId] } } });
    await prisma.driver.deleteMany({ where: { id: { in: [annaId, borisId] } } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    await app.close();
  });

  it('moves the trip, its Activity and the in-window violations to Boris', async () => {
    const response = await app.inject({
      method: 'PATCH',
      url: `/v1/trips/${tripId}/driver`,
      headers: headers(),
      payload: { driverId: borisId },
    });

    expect(response.statusCode).toBe(200);

    const trip = await tripRows(prisma).findUniqueOrThrow({ where: { id: tripId } });
    expect(trip.driverId).toBe(borisId);

    const rows = await prisma.activity.findMany({
      orderBy: { begin: 'asc' },
    });
    const byKey = new Map(
      rows.map((r) => [`${r.vehicleId}/${r.type}/${r.begin.toISOString()}`, r.driverId])
    );
    expect(byKey.get(`${vehicleId}/trip/2026-08-26T10:00:00.000Z`)).toBe(borisId);
    expect(byKey.get(`${vehicleId}/speeding/2026-08-26T10:20:00.000Z`)).toBe(borisId);
    expect(byKey.get(`${vehicleId}/speeding/2026-08-26T08:00:00.000Z`)).toBe(annaId);
    expect(byKey.get(`${otherVehicleId}/speeding/2026-08-26T10:30:00.000Z`)).toBe(annaId);
  });
});
