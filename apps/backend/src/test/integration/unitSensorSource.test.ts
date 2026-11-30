/**
 * Where a unit's sensors come from (#193), against a real database and the
 * real webhook: a refused write leaves the unit on the shared mapping, an
 * emptied list stays the unit's own and reads nothing, and going back to the
 * shared mapping is an action of its own.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { installed } from '../deviceRows.js';
import { type SensorHarness, sensorCall, sensorIngest } from './support/sensorHarness.js';

const ENV = {
  SKIP_AUTH: 'true',
  NODE_ENV: 'test',
  REDIS_MOCK: 'false',
  CLICKHOUSE_MOCK: 'false',
  TELEMETRY_BACKEND: 'postgres',
  FLESPI_WEBHOOK_SECRET: 'unit-sensor-source-secret',
};
const saved = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]));
Object.assign(process.env, ENV);

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'test-unit-sensor-source';
const IDENT = '359633100193193';
const T0 = Math.floor(Date.now() / 1000) - 3600;

const PARAMS = { 'position.speed': 42, 'engine.ignition.status': true };

let app: FastifyInstance;
let prisma: PrismaClient;
let vehicleId: string;

const h = {} as SensorHarness;
const url = (path = '') => `/v1/vehicles/${vehicleId}/sensors${path}`;
const call = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path = '', payload?: object) =>
  sensorCall(h, method, url(path), 'MANAGER', payload);
const list = async () => (await call('GET')).json();
const ingest = (offset: number) =>
  sensorIngest(h, {
    secret: ENV.FLESPI_WEBHOOK_SECRET,
    ident: IDENT,
    timestamp: T0 + offset,
    params: PARAMS,
  });

/** The unit is still on the shared mapping: no rows, no flag, the mapping's list. */
async function expectOnMapping() {
  expect(await prisma.sensor.count({ where: { vehicleId } })).toBe(0);
  const vehicle = await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
  expect(vehicle.ownSensors).toBe(false);
  const body = await list();
  expect(body.source).toBe('mapping');
  expect(body.data.length).toBeGreaterThan(0);
}

async function cleanUp() {
  const org = await prisma.organization.findUnique({ where: { slug: SLUG } });
  if (org) {
    await prisma.vehicle.deleteMany({ where: { organizationId: org.id } });
    await prisma.user.deleteMany({ where: { organizationId: org.id } });
    await prisma.organization.delete({ where: { id: org.id } });
  }
}

describeIntegration('Unit sensor list source', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();
    const orgId = (await prisma.organization.create({ data: { name: 'Source', slug: SLUG } })).id;
    const userId = (
      await prisma.user.create({
        data: {
          email: 'source@integration.com',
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
          name: 'Source truck',
          plateNumber: 'SRC 1',

          organizationId: orgId,
        },
      })
    ).id;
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

  it('a refused edit, delete or add leaves the unit on the shared mapping', async () => {
    const speed = (await list()).data.find((s: { type: string }) => s.type === 'speed');
    expect(speed.id).toMatch(/^mapping:/);

    const edit = await call('PATCH', `/${speed.id}`, { calculationTable: [{ x: 0, y: 0 }] });
    expect(edit.statusCode, edit.body).toBe(400);
    await expectOnMapping();

    const badValidator = await call('PATCH', `/${speed.id}`, { validatorId: 'mapping:nope' });
    expect(badValidator.statusCode, badValidator.body).toBe(404);
    await expectOnMapping();

    const gone = await call('DELETE', '/mapping:nope');
    expect(gone.statusCode, gone.body).toBe(404);
    await expectOnMapping();

    const duplicate = await call('POST', '', {
      type: 'analog',
      name: speed.name,
      parameter: 'can.speed',
    });
    expect(duplicate.statusCode, duplicate.body).toBe(409);
    await expectOnMapping();
  });

  it('removing every sensor leaves an own, empty list that reads nothing', async () => {
    expect((await ingest(0)).speed).toBe(42);
    for (let body = await list(); body.data.length > 0; body = await list()) {
      const res = await call('DELETE', `/${body.data[0].id}`);
      expect(res.statusCode, res.body).toBe(204);
    }

    expect(await list()).toMatchObject({ source: 'unit', fromSensors: true, data: [] });
    const vehicle = await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
    expect(vehicle.ownSensors).toBe(true);
    // No speed sensor: the store keeps 0 for a speed nobody read.
    expect((await ingest(10)).speed ?? 0).toBe(0);
  });

  it('goes back to the shared mapping only when asked, and a USER cannot', async () => {
    const user = await sensorCall(h, 'POST', url('/reset'), 'USER');
    expect(user.statusCode).toBe(403);

    const res = await call('POST', '/reset');
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json().source).toBe('mapping');
    await expectOnMapping();
    expect((await ingest(20)).speed).toBe(42);

    const again = await call('POST', '/reset');
    expect(again.statusCode, again.body).toBe(200);
    await expectOnMapping();
  });
});
