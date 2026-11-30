/**
 * Eco-Driving Integration Tests
 *
 * Drives the real telemetry pipeline (TripCalculator + HarshEventCalculator +
 * EcoDrivingCalculator -> Postgres Event persistence) against a live database,
 * then queries the dedicated eco analytics endpoint.
 *
 * Asserts:
 * - the TRIP_END Event row carries `ecoScore` (0–100) and `ecoBreakdown`,
 * - GET /v1/analytics/ecodriving/vehicles returns a score for the vehicle.
 *
 * Telemetry is fed through processEvents/saveEvents (the same path the webhook
 * route uses) so ClickHouse is not required. Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { installed } from '../deviceRows.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const shouldRunIntegrationTests = process.env.RUN_INTEGRATION_TESTS === 'true';
const describeIntegration = shouldRunIntegrationTests ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
let testOrgId: string;
let testUserId: string;

const DEVICE_ID = '555000111';

describeIntegration('Eco-Driving Integration', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-ecodriving-integration' },
      update: {},
      create: { name: 'Test EcoDriving Org', slug: 'test-ecodriving-integration' },
    });
    testOrgId = org.id;

    const user = await prisma.user.upsert({
      where: { email: 'eco-admin@example.com' },
      update: { organizationId: testOrgId, role: 'ADMIN' },
      create: {
        email: 'eco-admin@example.com',
        name: 'Eco Admin',
        role: 'ADMIN',
        organizationId: testOrgId,
      },
    });
    testUserId = user.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.vehicle.deleteMany({ where: { organizationId: testOrgId } });
    await prisma.user.deleteMany({ where: { organizationId: testOrgId } });
    await prisma.organization.deleteMany({ where: { id: testOrgId } });
    if (app) await app.close();
  });

  beforeEach(async () => {
    if (!prisma) return;
    await prisma.vehicle.deleteMany({ where: { organizationId: testOrgId } });
  });

  it('writes ecoScore + ecoBreakdown on TRIP_END and exposes it via the vehicles endpoint', async () => {
    const vehicle = await prisma.vehicle.create({
      data: {
        ...installed(testOrgId, { providerDeviceId: DEVICE_ID }),
        name: 'Eco Vehicle',
        plateNumber: 'ECO-1',

        organizationId: testOrgId,
        fuelTankVolume: 60,
        archivedAt: null,
      },
    });

    const { processEvents } = await import('../../services/ingest/processing.js');
    const { saveEvents } = await import('../../services/ingest/index.js');

    const deviceKey = DEVICE_ID;
    const base = new Date('2024-06-01T08:00:00Z').getTime();

    const makeMsg = (offsetSec: number, overrides: Record<string, unknown>) => ({
      message: {
        deviceId: DEVICE_ID,
        timestamp: new Date(base + offsetSec * 1000),
        lat: 40 + offsetSec * 0.0008,
        lon: -74 + offsetSec * 0.0008,
        altitude: null,
        speed: 0,
        course: 90,
        satellites: null,
        hdop: null,
        positionValid: true,
        ignition: true,
        movement: null,
        gsmSignal: null,
        batteryVoltage: null,
        externalVoltage: null,
        // fuelLevel is in LITERS (normalizer already converts %); declining = consumption.
        fuelLevel: 60,
        mileage: null,
        rawData: {},
        ...overrides,
      },
      vehicleId: vehicle.id,
      organizationId: testOrgId,
      deviceKey,
    });

    // A trip: ignition on + accelerate + cruise, fuel declining, then stop.
    const contexts = [
      makeMsg(0, { speed: 0, ignition: true, fuelLevel: 60 }),
      makeMsg(60, { speed: 45, fuelLevel: 59 }),
      makeMsg(120, { speed: 60, fuelLevel: 58 }),
      makeMsg(180, { speed: 55, fuelLevel: 57 }),
      makeMsg(240, { speed: 50, fuelLevel: 56 }),
      // Two stationary samples, not one. Ignition-off no longer ends a trip on
      // the sample that reports it: `ignitionOffGraceMs` (60 s by default) has
      // to elapse first, so a flag that drops and recovers cannot cut one
      // journey into fragments. A single stop sample leaves the trip open.
      makeMsg(900, { speed: 0, ignition: false, fuelLevel: 55 }),
      makeMsg(1020, { speed: 0, ignition: false, fuelLevel: 55 }),
    ];

    const { calculatorEvents, processingErrors } = await processEvents(
      app,
      contexts,
      new Set([deviceKey])
    );
    expect(processingErrors).toBe(0);

    const tripEnd = calculatorEvents.find((e) => e.type === 'TRIP_END');
    expect(tripEnd).toBeTruthy();
    // EcoDrivingCalculator decorated the in-memory event before persistence.
    expect(typeof tripEnd?.ecoScore).toBe('number');
    expect(tripEnd?.ecoScore).toBeGreaterThanOrEqual(0);
    expect(tripEnd?.ecoScore).toBeLessThanOrEqual(100);
    expect(tripEnd?.ecoBreakdown).toBeTruthy();

    await saveEvents(app, calculatorEvents);

    // The trip is an activity, and its metrics carry the eco fields.
    expect(await prisma.event.count({ where: { vehicleId: vehicle.id, type: 'TRIP_END' } })).toBe(
      0
    );
    const persisted = await prisma.activity.findFirst({
      where: { vehicleId: vehicle.id, type: 'trip' },
      orderBy: { begin: 'desc' },
    });
    expect(persisted).toBeTruthy();
    const metrics = persisted?.metrics as Record<string, unknown>;
    expect(Number(metrics.ecoScore)).toBeGreaterThan(0);
    const breakdown = metrics.ecoBreakdown as Record<string, unknown>;
    expect(breakdown).toBeTruthy();
    expect(breakdown).toHaveProperty('fuel');
    expect(breakdown).toHaveProperty('idling');
    expect(breakdown.rpmIncluded).toBe(false); // no RPM telemetry in this trip

    // The vehicles endpoint returns a score for the vehicle (RBAC: admin = all org).
    const from = new Date(base - 60_000).toISOString();
    const to = new Date(base + 3_600_000).toISOString();
    const res = await app.inject({
      method: 'GET',
      url: `/v1/analytics/ecodriving/vehicles?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      headers: { 'x-test-user-id': testUserId, 'x-test-org-id': testOrgId, 'x-test-role': 'ADMIN' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as {
      vehicles: Array<{
        vehicleId: string;
        tripCount: number;
        avgEcoScore: number | null;
        level: string | null;
      }>;
    };
    const row = body.vehicles.find((v) => v.vehicleId === vehicle.id);
    expect(row).toBeTruthy();
    expect(row?.tripCount).toBeGreaterThanOrEqual(1);
    expect(row?.avgEcoScore).not.toBeNull();
    expect(row?.level).toMatch(/Green|Yellow|Red/);
  });
});
