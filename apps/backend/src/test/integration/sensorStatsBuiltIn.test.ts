import { sensorFixtures } from './support/sensorFixtures.js';
/**
 * Built-in speed and mileage in trip statistics (#327), against a real
 * database and the real trip route. A unit on an old mapping that no sensor
 * list can stand for has no speed or mileage sensor row, yet its messages
 * carry both; the trip answers their statistics off the typed columns. A unit
 * with no sensor of the type and no built-in field still answers null.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { Prisma, PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { NormalizedMessage } from '../../types/index.js';
import { installed } from '../deviceRows.js';
import { tripRows } from '../tripRows.js';

const ENV = {
  SKIP_AUTH: 'true',
  NODE_ENV: 'test',
  REDIS_MOCK: 'false',
  CLICKHOUSE_MOCK: 'false',
  TELEMETRY_BACKEND: 'postgres',
};
const saved = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]));
Object.assign(process.env, ENV);

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'test-sensor-stats-builtin';
const MAPPED_IDENT = 'stats-builtin-mapped';
const PLAIN_IDENT = 'stats-builtin-plain';
const KEYS = 'speed.avg,mileage.delta';
const BASE = new Date('2026-09-12T06:00:00Z').getTime();
const at = (minutes: number) => new Date(BASE + minutes * 60_000);

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let mappedTripId: string;
let plainTripId: string;

function point(ident: string, minutes: number, mileage: number) {
  return {
    ident,
    timestamp: at(minutes),
    lat: 59.3,
    lon: 18.0,
    speed: 40,
    course: 0,
    ignition: true,
    mileage,
    rawData: {},
  } as unknown as NormalizedMessage;
}

async function get(url: string) {
  const response = await app.inject({
    method: 'GET',
    url,
    headers: { 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' },
  });
  return { status: response.statusCode, body: response.json() };
}

async function cleanUp() {
  const org = await prisma.organization.findUnique({ where: { slug: SLUG } });
  if (!org) return;
  const vehicles = await prisma.vehicle.findMany({
    where: { organizationId: org.id },
    select: { id: true },
  });
  const vehicleIds = vehicles.map((vehicle) => vehicle.id);
  await prisma.telemetry.deleteMany({ where: { ident: { in: [MAPPED_IDENT, PLAIN_IDENT] } } });
  await tripRows(prisma).deleteMany({ where: { vehicleId: { in: vehicleIds } } });
  await prisma.vehicle.deleteMany({ where: { organizationId: org.id } });
  await prisma.organization.delete({ where: { id: org.id } });
}

describeIntegration('Built-in fields in trip sensor statistics', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();

    orgId = (await prisma.organization.create({ data: { name: 'Built-in stats', slug: SLUG } })).id;

    const unit = async (
      name: string,
      ident: string,
      over: {
        sensors?: Prisma.SensorUncheckedCreateNestedManyWithoutVehicleInput;
        ownSensors?: boolean;
      }
    ) => {
      const vehicle = await prisma.vehicle.create({
        data: {
          ...installed(orgId, { ident }),
          name,
          plateNumber: name,
          organizationId: orgId,
          ...over,
        },
      });
      const trip = await tripRows(prisma).create({
        data: {
          organizationId: vehicle.organizationId,
          vehicleId: vehicle.id,
          startTime: at(0),
          endTime: at(3),
          distance: 10,
          duration: 180,
          maxSpeed: 50,
          avgSpeed: 40,
        },
      });
      return trip.id;
    };

    // A driver key slot without a text source has no sensor-list equivalent,
    // so this unit stays on its mapping with no sensor rows at all.
    mappedTripId = await unit('Mapped', MAPPED_IDENT, {
      sensors: sensorFixtures(orgId, {
        speed: { source: 'position.speed', unit: 'kmh' },
        mileage: { source: 'vehicle.mileage', unit: 'km' },
      }),
    });
    plainTripId = await unit('Plain', PLAIN_IDENT, { ownSensors: true });

    await prisma.telemetry.deleteMany({ where: { ident: { in: [MAPPED_IDENT, PLAIN_IDENT] } } });
    await app.telemetry.insertBatch([
      point(MAPPED_IDENT, 0, 1000),
      point(MAPPED_IDENT, 3, 1002),
      point(PLAIN_IDENT, 0, 2000),
      point(PLAIN_IDENT, 3, 2002),
    ]);
  });

  afterAll(async () => {
    if (prisma) await cleanUp();
    if (app) await app.close();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('answers the built-in speed and mileage of a unit without such sensors', async () => {
    const { status, body } = await get(`/v1/trips/${mappedTripId}?sensorStats=${KEYS}`);
    expect(status).toBe(200);
    expect(body.sensorStats).toEqual({
      'speed.avg': { value: 40, unit: 'km/h' },
      'mileage.delta': { value: 2, unit: 'km' },
    });
  });

  it('answers null when the unit has neither the sensors nor the built-in fields', async () => {
    const { status, body } = await get(`/v1/trips/${plainTripId}?sensorStats=${KEYS}`);
    expect(status).toBe(200);
    expect(body.sensorStats).toEqual({
      'speed.avg': { value: null, unit: null },
      'mileage.delta': { value: null, unit: null },
    });
  });
});
