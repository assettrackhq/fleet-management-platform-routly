/**
 * A trip a recalculation creates gets the driver ingest would have given it
 * (#215): whoever the assignment history says was driving when it began,
 * otherwise the vehicle's static driver — never chosen by a person.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { installed } from '../deviceRows.js';
import { tripRows } from '../tripRows.js';
import { morning, running } from './tripRecalculation.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
process.env.CLICKHOUSE_MOCK = 'false';
process.env.TELEMETRY_BACKEND = 'postgres';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const MIN = 60_000;
const DAY = new Date(
  Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()) -
    2 * 86_400_000
);
const at = (minutes: number) => new Date(DAY.getTime() + 8 * 60 * MIN + minutes * MIN);

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let userId: string;
let vehicleId: string;
const ident = `trip-driver-itest-${Date.now()}`;

describeIntegration('Trip recalculation gives new trips their driver', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    const org = await prisma.organization.upsert({
      where: { slug: 'test-trip-driver-integration' },
      update: {},
      create: { name: 'Trip Driver Org', slug: 'test-trip-driver-integration' },
    });
    orgId = org.id;
    const user = await prisma.user.upsert({
      where: { email: 'test-trip-driver@integration.com' },
      update: { organizationId: orgId },
      create: {
        email: 'test-trip-driver@integration.com',
        name: 'Ann',
        role: 'ADMIN',
        organizationId: orgId,
      },
    });
    userId = user.id;
    await app.telemetry.insertBatch(morning(ident, at(0)));
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
    await prisma.analysisProfile.deleteMany({ where: { vehicleId } });
    await prisma.event.deleteMany({ where: { vehicleId } });
    await tripRows(prisma).deleteMany({ where: { vehicleId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.driver.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    await prisma.telemetry.deleteMany({ where: { ident } });
    if (app) await app.close();
  });

  it('each drive gets the driver on the assignment of its time', async () => {
    const pairedTo = await prisma.driver.create({ data: { name: 'Sam', organizationId: orgId } });
    const keyed = await prisma.driver.create({ data: { name: 'Kim', organizationId: orgId } });
    const vehicle = await prisma.vehicle.create({
      data: {
        ...installed(orgId, { ident }),
        name: 'Truck',
        plateNumber: 'DRIVER-1',
        organizationId: orgId,
      },
    });
    vehicleId = vehicle.id;
    // Kim's key was in the reader for the first drive (0–20 min) and taken
    // out during the stop, before the second one (28–50 min).
    await prisma.driverAssignment.create({
      data: {
        organizationId: orgId,
        vehicleId,
        driverId: keyed.id,
        beganAt: at(-5),
        endedAt: at(24),
      },
    });
    // Sam takes over by hand when the key comes out.
    await prisma.driverAssignment.create({
      data: {
        organizationId: orgId,
        vehicleId,
        driverId: pairedTo.id,
        beganAt: at(24),
        source: 'MANUAL',
      },
    });

    const res = await app.inject({
      method: 'PUT' as const,
      url: '/v1/analysis-profiles',
      headers: { 'x-test-org-id': orgId, 'x-test-user-id': userId, 'x-test-role': 'ADMIN' },
      payload: {
        kind: 'trip',
        scope: 'VEHICLE',
        vehicleId,
        config: { detection: ['speed'], idleTimeoutMs: 5 * MIN },
      },
    });
    expect(res.statusCode).toBe(200);
    const { TripRecalculation } = await import('../../services/trip-detection/recalculation.js');
    const status = await new TripRecalculation(app).run(
      orgId,
      running(vehicleId, at(-60), at(180))
    );
    expect(status.error).toBeUndefined();

    const trips = await tripRows(prisma).findMany({
      where: { vehicleId },
      select: { driverId: true, driverOverridden: true },
      orderBy: { startTime: 'asc' },
    });
    expect(trips).toEqual([
      { driverId: keyed.id, driverOverridden: false },
      { driverId: pairedTo.id, driverOverridden: false },
    ]);
  });
});
