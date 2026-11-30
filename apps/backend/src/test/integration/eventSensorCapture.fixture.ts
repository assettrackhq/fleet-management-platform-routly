/**
 * Sensor values captured at the moment of an event (#267), against a real
 * database and the real webhook: an event type's output names sensor types,
 * the event it fires stores their values as `data.sensorValues`, and the
 * events journal returns them on the rows the caller's vehicle grants let
 * through. The Output tab's sensor list and the setting's validation too.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';

import type { FastifyInstance } from 'fastify';

import { afterAll, beforeAll, describe } from 'vitest';
import { installed } from '../deviceRows.js';
import { type SensorHarness, sensorIngest } from './support/sensorHarness.js';

const ENV = {
  SKIP_AUTH: 'true',
  NODE_ENV: 'test',
  REDIS_MOCK: 'false',
  CLICKHOUSE_MOCK: 'false',
  TELEMETRY_BACKEND: 'postgres',
  FLESPI_WEBHOOK_SECRET: 'event-sensor-capture-secret',
};

const saved = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]));

Object.assign(process.env, ENV);

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'test-event-sensor-capture';

const IDENT = '359633100267267';

const T0 = Math.floor(Date.now() / 1000) - 3600;

export const POINT_SLUG = 'capture-panic';

export const STATE_SLUG = 'capture-reefer-open';

const CAPTURED = ['fuel_level', 'temperature', 'rpm', 'load_weight'];

export let app: FastifyInstance;

export let prisma: PrismaClient;

let orgId: string;

export let vehicleId: string;

let scopedUserId: string;

const h = {} as SensorHarness;

export const admin = () => ({ 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' });

export const scoped = () => ({
  'x-test-org-id': orgId,
  'x-test-user-id': scopedUserId,
  'x-test-role': 'USER',
});

const ingest = (offset: number, params: Record<string, unknown>) =>
  sensorIngest(h, {
    secret: ENV.FLESPI_WEBHOOK_SECRET,
    ident: IDENT,
    timestamp: T0 + offset,
    params,
  });

export async function get(url: string, headers = admin()) {
  const response = await app.inject({ method: 'GET', url, headers });
  return { status: response.statusCode, body: response.json() };
}

async function cleanUp() {
  await prisma.eventTypeConfig.deleteMany({ where: { slug: { in: [POINT_SLUG, STATE_SLUG] } } });
  const org = await prisma.organization.findUnique({ where: { slug: SLUG } });
  if (!org) return;
  await prisma.telemetry.deleteMany({ where: { ident: IDENT } });
  await prisma.userVehicleGrant.deleteMany({ where: { organizationId: org.id } });
  await prisma.vehicle.deleteMany({ where: { organizationId: org.id } });
  await prisma.user.deleteMany({ where: { organizationId: org.id } });
  await prisma.organization.delete({ where: { id: org.id } });
}

export function registerFixtures() {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();

    orgId = (await prisma.organization.create({ data: { name: 'Capture', slug: SLUG } })).id;
    Object.assign(h, { app, orgId, userId: '' });
    vehicleId = (
      await prisma.vehicle.create({
        data: {
          ...installed(orgId, { ident: IDENT }),
          name: 'Reefer',
          plateNumber: 'CAP 1',

          organizationId: orgId,
          ownSensors: true,
        },
      })
    ).id;
    await prisma.sensor.createMany({
      data: [
        { type: 'fuel_level', name: 'fuelLevel', parameter: 'can.fuel.level', unit: 'L' },
        { type: 'temperature', name: 'cold', parameter: 'cold.room', unit: '°C' },
        { type: 'rpm', name: 'rpm', parameter: 'engine.rpm', unit: 'rpm' },
      ].map((sensor) => ({ ...sensor, organizationId: orgId, vehicleId })),
    });
    // A user granted another vehicle only.
    const other = await prisma.vehicle.create({
      data: { name: 'Other', plateNumber: 'CAP 2', organizationId: orgId, ownSensors: true },
    });
    scopedUserId = (
      await prisma.user.create({
        data: { email: 'scoped@capture.test', name: 'S', role: 'USER', organizationId: orgId },
      })
    ).id;
    await prisma.userVehicleGrant.create({
      data: { userId: scopedUserId, vehicleId: other.id, organizationId: orgId },
    });

    const type = (slug: string, field: string, stateMode: 'POINT' | 'STATEFUL') =>
      prisma.eventTypeConfig.create({
        data: {
          name: slug,
          slug,
          triggerType: 'THRESHOLD',
          triggerConfig: { field, operator: 'gt', value: 0 },
          outputConfig: { sensors: CAPTURED },
          stateMode,
        },
      });
    await type(POINT_SLUG, 'capture.panic', 'POINT');
    await type(STATE_SLUG, 'capture.open', 'STATEFUL');
    app.eventConfig.invalidateCache();
    await app.cache.delete('device-index:v2');
    await app.cache.delete('sensor-definitions:v2');

    // rpm only twenty minutes before: past the lookback by the time anything fires.
    await ingest(-1200, { 'engine.rpm': 1500, 'can.fuel.level': 52 });
    await ingest(0, { 'can.fuel.level': 50, 'cold.room': -18.5 });
    await ingest(60, { 'can.fuel.level': 49, 'cold.room': -18, 'capture.panic': 1 });
    await ingest(120, { 'can.fuel.level': 48.5, 'capture.open': 1 });
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.event.deleteMany({ where: { vehicleId } });
      await prisma.activity.deleteMany({ where: { vehicleId } });
      await cleanUp();
    }
    app?.eventConfig.invalidateCache();
    await app?.close();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}
