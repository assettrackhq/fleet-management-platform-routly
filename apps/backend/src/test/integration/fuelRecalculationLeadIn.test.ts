/**
 * Fuel recalculation reads a lead-in before its period (#215): a fill whose
 * rise is only a fill against the readings before `from` is detected again
 * rather than deleted, and what the lead-in detects is never written.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { NormalizedMessage } from '../../types/index.js';
import { installed } from '../deviceRows.js';
import { running } from './tripRecalculation.fixtures.js';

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
const [FROM, TO] = [at(0), at(120)];

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let vehicleId: string;
const ident = `fuel-lead-in-itest-${Date.now()}`;

/**
 * Parked, a reading a minute from an hour before `from`: 60 L, filled to
 * 100 L forty minutes before `from`, and to 160 L in one step at `from`.
 */
function parked(): NormalizedMessage[] {
  const messages: NormalizedMessage[] = [];
  for (let minute = -60; minute <= 60; minute += 1) {
    messages.push({
      ident,
      timestamp: at(minute),
      lat: 59,
      lon: 18,
      speed: 0,
      course: 0,
      satellites: 9,
      ignition: false,
      positionValid: true,
      fuelLevel: minute < -40 ? 60 : minute < 0 ? 100 : 160,
      rawData: {},
    } as unknown as NormalizedMessage);
  }
  return messages;
}

async function recalculate(from: Date, to: Date) {
  const { FuelRecalculation } = await import('../../services/fuel/recalculation.js');
  const status = await new FuelRecalculation(app).run(orgId, running(vehicleId, from, to));
  expect(status.error).toBeUndefined();
  expect(status.state).toBe('done');
  return status;
}

const fills = () =>
  prisma.event.findMany({
    where: { vehicleId, type: 'FUEL_FILL' },
    orderBy: { timestamp: 'asc' },
    select: { id: true, timestamp: true },
  });

describeIntegration('Fuel recalculation lead-in', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    const org = await prisma.organization.upsert({
      where: { slug: 'test-fuel-lead-in-integration' },
      update: {},
      create: { name: 'Fuel Lead-in Org', slug: 'test-fuel-lead-in-integration' },
    });
    orgId = org.id;
    const vehicle = await prisma.vehicle.create({
      data: {
        ...installed(orgId, { ident }),
        name: 'Tanker',
        plateNumber: 'LEADIN-1',
        organizationId: orgId,
      },
    });
    vehicleId = vehicle.id;
    await app.telemetry.insertBatch(parked());
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.event.deleteMany({ where: { vehicleId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    await prisma.telemetry.deleteMany({ where: { ident } });
    if (app) await app.close();
  });

  it('re-detects a fill at `from` and writes nothing the lead-in found', async () => {
    // Over the whole hour first, as ingest saw it: both fills.
    await recalculate(at(-120), TO);
    const stored = await fills();
    expect(stored.map((f) => f.timestamp)).toEqual([at(-40), at(0)]);
    // The earlier fill was never stored, so a write before `from` would show.
    await prisma.event.deleteMany({ where: { id: stored[0].id } });

    const status = await recalculate(FROM, TO);
    expect(status.eventsRemoved).toBe(0);
    expect(status.eventsAdded).toBe(0);
    expect(await fills()).toEqual([stored[1]]);
  });
});
