/**
 * A device type's sensor template (#110) against a real database and the real
 * webhook: applying it gives a unit those sensors, read on the next message,
 * and editing them afterwards leaves the template as it was.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { installed } from '../deviceRows.js';
import { type SensorHarness, sensorCall, sensorIngest } from './support/sensorHarness.js';

const ENV = {
  SKIP_AUTH: 'true',
  NODE_ENV: 'test',
  REDIS_MOCK: 'false',
  CLICKHOUSE_MOCK: 'false',
  TELEMETRY_BACKEND: 'postgres',
  FLESPI_WEBHOOK_SECRET: 'sensor-templates-secret',
};
const saved = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]));
Object.assign(process.env, ENV);

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'test-sensor-templates';
const IDENT = '359633100110111';
const T0 = Math.floor(Date.now() / 1000) - 3600;
const TEMPLATE_VENDOR = 'Sensors itest';

const h = {} as SensorHarness;
let prisma: PrismaClient;
let vehicleId: string;

const call = (method: 'GET' | 'POST' | 'PATCH', url: string, role = 'MANAGER', payload?: object) =>
  sensorCall(h, method, url, role, payload);
const ingest = (offset: number, params: Record<string, unknown>) =>
  sensorIngest(h, {
    secret: ENV.FLESPI_WEBHOOK_SECRET,
    ident: IDENT,
    timestamp: T0 + offset,
    params,
  });

async function cleanUp() {
  await prisma.deviceType.deleteMany({ where: { vendor: TEMPLATE_VENDOR } });
  const org = await prisma.organization.findUnique({ where: { slug: SLUG } });
  if (org) {
    await prisma.vehicle.deleteMany({ where: { organizationId: org.id } });
    await prisma.user.deleteMany({ where: { organizationId: org.id } });
    await prisma.organization.delete({ where: { id: org.id } });
  }
}

describeIntegration('Sensor templates', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    const app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();
    const org = await prisma.organization.create({ data: { name: 'Templates', slug: SLUG } });
    const user = await prisma.user.create({
      data: {
        email: 'templates@integration.com',
        name: 'T',
        role: 'MANAGER',
        organizationId: org.id,
      },
    });
    Object.assign(h, { app, orgId: org.id, userId: user.id });
    vehicleId = (
      await prisma.vehicle.create({
        data: {
          ...installed(org.id, { ident: IDENT }),
          name: 'Template truck',
          plateNumber: 'TPL 1',

          organizationId: org.id,
        },
      })
    ).id;
    await app.cache.delete('device-index:v2');
  });

  afterAll(async () => {
    if (prisma) await cleanUp();
    await h.app?.close();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it("applies a device type's template, which later edits leave alone", async () => {
    const sensorTemplate = [
      { type: 'speed', name: 'speed', parameter: 'position.speed', config: { unit: 'kmh' } },
      { type: 'ignition', name: 'ignition', parameter: 'engine.ignition.status' },
      { type: 'rpm', name: 'rpm', parameter: 'can.engine.rpm', validator: 'ignition' },
    ];
    const type = await call('POST', '/v1/device-types', 'SUPER_ADMIN', {
      vendor: TEMPLATE_VENDOR,
      model: 'T1',
      sensorTemplate,
    });
    expect(type.statusCode, type.body).toBe(201);
    const deviceTypeId = type.json().id;
    const duplicate = [{ ...sensorTemplate[0] }, { ...sensorTemplate[0] }];
    const bad = await call('PATCH', `/v1/device-types/${deviceTypeId}`, 'SUPER_ADMIN', {
      sensorTemplate: duplicate,
    });
    expect(bad.statusCode).toBe(400);

    const url = `/v1/vehicles/${vehicleId}/sensors/apply-template`;
    expect((await call('POST', url, 'USER', { deviceTypeId })).statusCode).toBe(403);
    const applied = await call('POST', url, 'MANAGER', { deviceTypeId, replace: true });
    expect(applied.statusCode, applied.body).toBe(200);
    expect(applied.json().source).toBe('unit');
    const list = applied.json().data as { id: string; name: string; validatorId: string | null }[];
    expect(list.map((s) => s.name).sort()).toEqual(['ignition', 'rpm', 'speed']);
    const ignition = list.find((s) => s.name === 'ignition');
    expect(list.find((s) => s.name === 'rpm')?.validatorId).toBe(ignition?.id);
    expect((await call('POST', url, 'MANAGER', { deviceTypeId })).statusCode).toBe(409);

    const values = await ingest(40, { 'position.speed': 60, 'engine.ignition.status': true });
    expect(values.speed).toBeCloseTo(60, 0);
    expect(values.ignition).toBe(1);

    const speedId = list.find((s) => s.name === 'speed')?.id;
    const edit = await call('PATCH', `/v1/vehicles/${vehicleId}/sensors/${speedId}`, 'MANAGER', {
      parameter: 'can.vehicle.speed',
    });
    expect(edit.statusCode, edit.body).toBe(200);
    const stored = await prisma.deviceType.findUniqueOrThrow({ where: { id: deviceTypeId } });
    expect(stored.sensorTemplate).toEqual(sensorTemplate);
  });
});
