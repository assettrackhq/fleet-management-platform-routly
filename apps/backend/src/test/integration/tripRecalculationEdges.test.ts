/**
 * Trip recalculation at its edges (#202): a stored trip it no longer detects
 * is kept when a driver is on it, and a trip that reaches past either end of
 * the period never loses its TRIP_START.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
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
const ident = `trip-edges-itest-${Date.now()}`;

async function recalculate(from: Date, to: Date, config: Record<string, unknown> = {}) {
  const res = await app.inject({
    method: 'PUT' as const,
    url: '/v1/analysis-profiles',
    headers: { 'x-test-org-id': orgId, 'x-test-user-id': userId, 'x-test-role': 'ADMIN' },
    payload: {
      kind: 'trip',
      scope: 'VEHICLE',
      vehicleId,
      config: { detection: ['speed'], idleTimeoutMs: 5 * MIN, ...config },
    },
  });
  expect(res.statusCode).toBe(200);
  const { TripRecalculation } = await import('../../services/trip-detection/recalculation.js');
  const status = await new TripRecalculation(app).run(orgId, running(vehicleId, from, to));
  expect(status.error).toBeUndefined();
  expect(status.state).toBe('done');
  return tripRows(prisma).findMany({ where: { vehicleId }, orderBy: { startTime: 'asc' } });
}

const overrideDriver = (tripId: string, driverId: string | null) =>
  app.inject({
    method: 'PATCH' as const,
    url: `/v1/trips/${tripId}/driver`,
    headers: { 'x-test-org-id': orgId, 'x-test-user-id': userId, 'x-test-role': 'ADMIN' },
    payload: { driverId },
  });

describeIntegration('Trip recalculation at its edges', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    const org = await prisma.organization.upsert({
      where: { slug: 'test-trip-edges-integration' },
      update: {},
      create: { name: 'Trip Edges Org', slug: 'test-trip-edges-integration' },
    });
    orgId = org.id;
    const user = await prisma.user.upsert({
      where: { email: 'test-trip-edges@integration.com' },
      update: { organizationId: orgId },
      create: {
        email: 'test-trip-edges@integration.com',
        name: 'Ann',
        role: 'ADMIN',
        organizationId: orgId,
      },
    });
    userId = user.id;
    const vehicle = await prisma.vehicle.create({
      data: {
        ...installed(orgId, { ident }),
        name: 'Truck',
        plateNumber: 'EDGES-1',
        organizationId: orgId,
      },
    });
    vehicleId = vehicle.id;
    await app.telemetry.insertBatch(morning(ident, at(0)));
  });

  beforeEach(async () => {
    if (!prisma) return;
    await prisma.event.deleteMany({ where: { vehicleId } });
    await tripRows(prisma).deleteMany({ where: { vehicleId } });
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
    await prisma.analysisProfile.deleteMany({ where: { vehicleId } });
    await prisma.event.deleteMany({ where: { vehicleId } });
    await tripRows(prisma).deleteMany({ where: { vehicleId } });
    await prisma.driver.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    await prisma.telemetry.deleteMany({ where: { ident } });
    if (app) await app.close();
  });

  it('the driver override marks the driver as chosen, clearing it included', async () => {
    const [first, second] = await recalculate(at(-60), at(180));
    expect(first.driverOverridden).toBe(false);
    const driver = await prisma.driver.create({ data: { name: 'Cy', organizationId: orgId } });
    const set = await overrideDriver(first.id, driver.id);
    expect(set.statusCode).toBe(200);
    expect(set.json()).not.toHaveProperty('driverOverridden');
    expect((await overrideDriver(second.id, null)).statusCode).toBe(200);
    const flags = await tripRows(prisma).findMany({
      where: { vehicleId },
      select: { driverId: true, driverOverridden: true },
      orderBy: { startTime: 'asc' },
    });
    expect(flags).toEqual([
      { driverId: driver.id, driverOverridden: true },
      { driverId: null, driverOverridden: true },
    ]);
  });

  it('deletes an orphan whose driver ingest resolved, keeps one whose driver a person set', async () => {
    const [first, second] = await recalculate(at(-60), at(180));
    const driver = await prisma.driver.create({ data: { name: 'Bo', organizationId: orgId } });
    // Ingest resolves the vehicle's driver onto every trip it writes.
    await tripRows(prisma).updateMany({
      where: { vehicleId },
      data: { organizationId: orgId, driverId: driver.id },
    });
    expect((await overrideDriver(first.id, driver.id)).statusCode).toBe(200);

    // Neither drive is long enough any more: both are orphans.
    const trips = await recalculate(at(-60), at(180), { minTripDistanceKm: 1000 });
    expect(trips.map((t) => t.id)).toEqual([first.id]);
    expect(trips[0]).toMatchObject({ driverId: driver.id, driverOverridden: true });
    expect(await tripRows(prisma).findUnique({ where: { id: second.id } })).toBeNull();
  });

  it('writes the start of a trip under way at `from` whose start moved', async () => {
    const [first] = await recalculate(at(-60), at(180));
    // As if stored a minute later than detection now puts it.
    const later = new Date(first.startTime.getTime() + MIN);
    await tripRows(prisma).update({
      where: { id: first.id },
      data: { organizationId: orgId, startTime: later },
    });

    // The period starts ten minutes into the first drive; the lead-in sees it begin.
    const trips = await recalculate(at(10), at(180));
    expect(trips[0].id).toBe(first.id);
    expect(trips[0].startTime).toEqual(first.startTime);
    expect(trips).toHaveLength(2);
  });

  it('writes nothing for a trip still running when recalculated up to now', async () => {
    const now = Date.now();
    const driving = morning(ident, new Date(now - 30 * MIN))
      .slice(1, 175)
      .map((m) => ({ ...m, speed: 50 }));
    await app.telemetry.insertBatch(driving);

    expect(await recalculate(new Date(now - 2 * 60 * MIN), new Date())).toHaveLength(0);
  });
});
