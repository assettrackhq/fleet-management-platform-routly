import { sensorFixtures } from './support/sensorFixtures.js';
/**
 * Built-in fields captured with an event (#324), against a real database and
 * the real webhook. A unit on an old mapping that no sensor list can stand
 * for has no speed or mileage sensor row, yet its messages carry both; an
 * event capturing them stores the message's own values. On a unit with a
 * configured speed sensor, that sensor wins over the position's speed.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import { eventTypeOfSlug } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { installed } from '../deviceRows.js';
import { type SensorHarness, sensorIngest } from './support/sensorHarness.js';

const ENV = {
  SKIP_AUTH: 'true',
  NODE_ENV: 'test',
  REDIS_MOCK: 'false',
  CLICKHOUSE_MOCK: 'false',
  TELEMETRY_BACKEND: 'postgres',
  FLESPI_WEBHOOK_SECRET: 'event-builtin-capture-secret',
};
const saved = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]));
Object.assign(process.env, ENV);

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'test-event-builtin-capture';
const TYPE_SLUG = 'capture-builtin-panic';
const MAPPED_IDENT = '359633100324001';
const OWN_IDENT = '359633100324002';
const T0 = Math.floor(Date.now() / 1000) - 3600;

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let mappedId: string;
let ownId: string;

const h = {} as SensorHarness;
const admin = () => ({ 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' });
const ingest = (ident: string, params: Record<string, unknown>) =>
  sensorIngest(h, { secret: ENV.FLESPI_WEBHOOK_SECRET, ident, timestamp: T0, params });

async function capturedOn(vehicleId: string) {
  const event = await prisma.event.findFirstOrThrow({
    where: { vehicleId, type: eventTypeOfSlug(TYPE_SLUG) },
  });
  return (event.data as Record<string, unknown>).sensorValues;
}

async function cleanUp() {
  await prisma.eventTypeConfig.deleteMany({ where: { slug: TYPE_SLUG } });
  const org = await prisma.organization.findUnique({ where: { slug: SLUG } });
  if (!org) return;
  await prisma.telemetry.deleteMany({ where: { ident: { in: [MAPPED_IDENT, OWN_IDENT] } } });
  await prisma.vehicle.deleteMany({ where: { organizationId: org.id } });
  await prisma.organization.delete({ where: { id: org.id } });
}

describeIntegration('Built-in fields captured with an event', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();

    orgId = (await prisma.organization.create({ data: { name: 'Built-in', slug: SLUG } })).id;
    Object.assign(h, { app, orgId, userId: '' });
    // A driver key slot without a text source has no sensor-list equivalent,
    // so this unit stays on its mapping with no sensor rows at all.
    mappedId = (
      await prisma.vehicle.create({
        data: {
          ...installed(orgId, { ident: MAPPED_IDENT }),
          name: 'Mapped',
          plateNumber: 'BIC 1',

          organizationId: orgId,
          sensors: sensorFixtures(orgId, {
            speed: { source: 'position.speed', unit: 'kmh' },
            mileage: { source: 'vehicle.mileage', unit: 'km' },
          }),
        },
      })
    ).id;
    ownId = (
      await prisma.vehicle.create({
        data: {
          ...installed(orgId, { ident: OWN_IDENT }),
          name: 'Own',
          plateNumber: 'BIC 2',

          organizationId: orgId,
          ownSensors: true,
        },
      })
    ).id;
    await prisma.sensor.create({
      data: {
        organizationId: orgId,
        vehicleId: ownId,
        type: 'speed',
        name: 'speed',
        parameter: 'can.speed',
        unit: 'km/h',
      },
    });

    await prisma.eventTypeConfig.create({
      data: {
        name: TYPE_SLUG,
        slug: TYPE_SLUG,
        triggerType: 'THRESHOLD',
        triggerConfig: { field: 'capture.panic', operator: 'gt', value: 0 },
        outputConfig: { sensors: ['speed', 'mileage'] },
        stateMode: 'POINT',
      },
    });
    app.eventConfig.invalidateCache();
    await app.cache.delete('device-index:v2');
    await app.cache.delete('sensor-definitions:v2');

    const message = { 'position.speed': 57, 'vehicle.mileage': 12345.5, 'capture.panic': 1 };
    await ingest(MAPPED_IDENT, message);
    await ingest(OWN_IDENT, { ...message, 'can.speed': 61 });
  });

  afterAll(async () => {
    if (prisma) await cleanUp();
    app?.eventConfig.invalidateCache();
    await app?.close();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('captures the message’s own speed and mileage on a unit without such sensors', async () => {
    expect(await capturedOn(mappedId)).toEqual({
      speed: { value: 57, unit: 'km/h' },
      mileage: { value: 12345.5, unit: 'km' },
    });
  });

  it('reads a configured speed sensor over the position’s speed', async () => {
    expect(await capturedOn(ownId)).toEqual({
      speed: { value: 61, unit: 'km/h' },
      mileage: { value: null, unit: 'km' },
    });
  });

  it('offers the built-in fields for the units whose mapping fills them', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/admin/sensor-types',
      headers: admin(),
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().data).toEqual([
      { type: 'mileage', units: 1 },
      { type: 'speed', units: 2 },
    ]);
  });
});
