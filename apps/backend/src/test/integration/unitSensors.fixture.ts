import { sensorFixtures } from './support/sensorFixtures.js';
/**
 * A unit's sensor list (#110) against a real database and the real webhook:
 * a read shows the shared mapping as a list without storing it, the first
 * edit gives the unit its own list with the same values, and edits reach the
 * next message while the shared mapping keeps reaching units nobody edited.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';

import type { FastifyInstance } from 'fastify';

import { afterAll, beforeAll, describe } from 'vitest';
import { installed } from '../deviceRows.js';
import { type SensorHarness, sensorCall, sensorIngest } from './support/sensorHarness.js';

const ENV = {
  SKIP_AUTH: 'true',
  NODE_ENV: 'test',
  REDIS_MOCK: 'false',
  CLICKHOUSE_MOCK: 'false',
  TELEMETRY_BACKEND: 'postgres',
  FLESPI_WEBHOOK_SECRET: 'unit-sensors-secret',
};

const saved = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]));

Object.assign(process.env, ENV);

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'test-unit-sensors';

const IDENT = '359633100110110';

export const T0 = Math.floor(Date.now() / 1000) - 3600;

const MAPPING = {
  trackerType: 'teltonika',
  speed: { source: 'position.speed', unit: 'kmh' },
  fuel: {
    source: 'custom.lls_lvl_add1',
    type: 'raw',
    invalidAtOrAbove: 32768,
    calibration: [
      { raw: 0, liters: 0 },
      { raw: 1000, liters: 100 },
      { raw: 4000, liters: 400 },
    ],
  },
  ignition: { source: 'engine.ignition.status', fallback: { source: 'din', bit: 0 } },
  externalVoltage: { source: 'external.powersource.voltage', unit: 'mv' },
};

export let app: FastifyInstance;

export let prisma: PrismaClient;

export let orgId: string;

let userId: string;

export let vehicleId: string;

export let untouchedId: string;

const h = {} as SensorHarness;

export const call = (
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  url: string,
  role = 'MANAGER',
  payload?: object
) => sensorCall(h, method, url, role, payload);

export const ingest = (offset: number, params: Record<string, unknown>) =>
  sensorIngest(h, {
    secret: ENV.FLESPI_WEBHOOK_SECRET,
    ident: IDENT,
    timestamp: T0 + offset,
    params,
  });

export const PARAMS = {
  'position.speed': 42,
  'custom.lls_lvl_add1': 2500,
  din: 1,
  'external.powersource.voltage': 27_400,
};

async function cleanUp() {
  const org = await prisma.organization.findUnique({ where: { slug: SLUG } });
  if (org) {
    await prisma.vehicle.deleteMany({ where: { organizationId: org.id } });
    await prisma.user.deleteMany({ where: { organizationId: org.id } });
    await prisma.organization.delete({ where: { id: org.id } });
  }
}

export function registerFixtures() {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();
    orgId = (await prisma.organization.create({ data: { name: 'Sensors', slug: SLUG } })).id;
    userId = (
      await prisma.user.create({
        data: {
          email: 'sensors@integration.com',
          name: 'S',
          role: 'MANAGER',
          organizationId: orgId,
        },
      })
    ).id;
    Object.assign(h, { app, orgId, userId });
    vehicleId = (
      await prisma.vehicle.create({
        data: {
          ...installed(orgId, { ident: IDENT }),
          name: 'LLS truck',
          plateNumber: 'SEN 1',

          organizationId: orgId,
          sensors: sensorFixtures(orgId, MAPPING, {
            doorFront: { type: 'digital', sources: ['din'], bit: 2, invert: false },
          }),
          ownSensors: true,
        },
      })
    ).id;
    untouchedId = (
      await prisma.vehicle.create({
        data: {
          name: 'Untouched truck',
          plateNumber: 'SEN 2',
          organizationId: orgId,
          ...installed(orgId, { deviceTypeId: '09aeabe7-6e02-59be-afcd-a64eaef46441' }),
        },
      })
    ).id;
    await prisma.sensorMapping.create({
      data: {
        organizationId: orgId,
        trackerType: 'teltonika',
        definitions: { doorFront: { type: 'digital', sources: ['din'], bit: 2 } },
      },
    });
    await app.cache.delete('device-index:v2');
    await app.cache.delete('sensor-definitions:v2');
  });

  afterAll(async () => {
    if (prisma) await cleanUp();
    await app?.close();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}
