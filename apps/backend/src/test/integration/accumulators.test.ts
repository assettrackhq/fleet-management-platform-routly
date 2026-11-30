/**
 * Running totals against a real database.
 *
 * The unit tests cover the arithmetic. What only this can catch: that the total
 * survives being written and read back, that a calibration is not undone by the
 * next batch of telemetry, and that the API speaks kilometres while the store
 * keeps metres.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AccumulatorService } from '../../services/sensors/AccumulatorService.js';
import { installed } from '../deviceRows.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
process.env.CLICKHOUSE_MOCK = 'false';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let vehicleId: string;

const BASE = new Date('2026-08-29T08:00:00Z').getTime();
const headers = () => ({ 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' });

function message(minute: number, over: Record<string, unknown> = {}) {
  return {
    ident: 'accum-1',
    timestamp: new Date(BASE + minute * 60_000),
    lat: 59.33 + minute * 0.001,
    lon: 18.06,
    altitude: 0,
    speed: 40,
    course: 0,
    satellites: 8,
    hdop: 1,
    positionValid: true,
    ignition: true,
    movement: null,
    gsmSignal: 20,
    batteryVoltage: 4,
    externalVoltage: 13,
    fuelLevel: 50,
    mileage: null,
    rawData: {},
    ...over,
  };
}

describeIntegration('Vehicle accumulators', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-accumulators' },
      update: {},
      create: { name: 'Accumulators', slug: 'test-accumulators' },
    });
    orgId = org.id;

    vehicleId = (
      await prisma.vehicle.create({
        data: {
          ...installed(orgId, { ident: 'accum-1' }),
          name: 'Truck',
          plateNumber: 'ACC-1',
          organizationId: orgId,
        },
      })
    ).id;
  });

  afterAll(async () => {
    await prisma.vehicleAccumulator.deleteMany({ where: { vehicleId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.delete({ where: { id: orgId } });
    await app.close();
  });

  beforeEach(async () => {
    await prisma.vehicleAccumulator.deleteMany({ where: { vehicleId } });
  });

  const apply = (messages: ReturnType<typeof message>[]) =>
    new AccumulatorService(app).apply([
      { vehicleId, organizationId: orgId, messages: messages as never },
    ]);

  it('carries a total across two batches', async () => {
    await apply([message(0), message(1)]);
    const readings = await apply([message(2), message(3)]);

    // Roughly 111 m per 0.001 degree of latitude, three steps of it.
    expect(readings.get(vehicleId)!.odometer).toBeGreaterThan(300);
    expect(readings.get(vehicleId)!.engineHours).toBe(180);
  });

  it('does not double-count a redelivered batch', async () => {
    const first = await apply([message(0), message(1)]);
    const before = await prisma.vehicleAccumulator.findMany({
      where: { vehicleId },
      orderBy: { kind: 'asc' },
    });

    const second = await apply([message(0), message(1)]);

    expect(second.get(vehicleId)).toEqual(first.get(vehicleId));
    const after = await prisma.vehicleAccumulator.findMany({
      where: { vehicleId },
      orderBy: { kind: 'asc' },
    });
    expect(after.map((r) => [r.kind, r.raw])).toEqual(before.map((r) => [r.kind, r.raw]));
  });

  it('keeps a calibration that lands between two batches', async () => {
    await apply([message(0), message(1)]);

    // The operator reads 250 000 km off the dashboard while telemetry is
    // arriving. A batch that wrote `offset` back from its own snapshot would
    // discard this the moment the next message landed.
    await new AccumulatorService(app).setReading(vehicleId, 'ODOMETER', 250_000_000);
    const readings = await apply([message(2), message(3)]);

    expect(readings.get(vehicleId)!.odometer).toBeGreaterThan(250_000_000);
  });

  it('writes nothing for a batch that says nothing', async () => {
    await apply([message(0)]);
    const before = await prisma.vehicleAccumulator.findFirst({
      where: { vehicleId, kind: 'ODOMETER' },
    });

    await apply([message(1, { lat: null, lon: null, ignition: false })]);
    const after = await prisma.vehicleAccumulator.findFirst({
      where: { vehicleId, kind: 'ODOMETER' },
    });

    expect(after!.raw).toBe(before!.raw);
  });

  it('serves the reading in the units a dashboard shows', async () => {
    await new AccumulatorService(app).setReading(vehicleId, 'ODOMETER', 250_000_000);
    await new AccumulatorService(app).setReading(vehicleId, 'ENGINE_HOURS', 7200);

    const response = await app.inject({
      method: 'GET',
      url: `/v1/vehicles/${vehicleId}/accumulators`,
      headers: headers(),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ odometerKm: 250_000, engineHours: 2 });
  });

  it('calibrates through the API in those same units', async () => {
    const response = await app.inject({
      method: 'PUT',
      url: `/v1/vehicles/${vehicleId}/accumulators`,
      headers: headers(),
      payload: { odometerKm: 12_345, engineHours: 500 },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ odometerKm: 12_345, engineHours: 500 });

    const stored = await prisma.vehicleAccumulator.findMany({ where: { vehicleId } });
    // Metres and seconds underneath, whatever the API said.
    expect(stored.find((r) => r.kind === 'ODOMETER')!.offset).toBe(12_345_000);
    expect(stored.find((r) => r.kind === 'ENGINE_HOURS')!.offset).toBe(1_800_000);
  });
});
