/**
 * /v1/devices and /v1/device-types (#109) against a real database: the type's
 * schema decides what a device may hold, secrets go in and never come out,
 * only admins write, and moving a device moves what Flespi ingest resolves.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';

import type { FastifyInstance } from 'fastify';

import { afterAll, beforeAll, describe, expect, vi } from 'vitest';

const ENV = {
  SKIP_AUTH: 'true',
  NODE_ENV: 'test',
  REDIS_MOCK: 'false',
  CLICKHOUSE_MOCK: 'false',
  TELEMETRY_BACKEND: 'postgres',
  FLESPI_WEBHOOK_SECRET: 'devices-flespi-secret',
  SECRETS_MASTER_KEY: 'e'.repeat(64),
};

const saved = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]));

Object.assign(process.env, ENV);

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let fixtureSlug = 'test-devices-api';

export const IDENT = '359633100109500';

export const PIN = 'sms-pin-8812';

let app: FastifyInstance;

export let prisma: PrismaClient;

let orgId: string;

let userId: string;

export let typeId: string;

export let deviceId: string;

export const vehicles: string[] = [];

export function call(
  method: 'GET' | 'POST' | 'PATCH',
  url: string,
  role = 'ADMIN',
  payload?: object
) {
  return app.inject({
    method,
    url,
    payload,
    headers: {
      'x-test-org-id': orgId,
      'x-test-user-id': userId,
      'x-test-role': role,
      ...(url === '/webhook/flespi' ? { 'x-webhook-secret': ENV.FLESPI_WEBHOOK_SECRET } : {}),
    },
  });
}

export async function matchedVehicle(): Promise<boolean> {
  await app.cache.delete('device-index:v2');
  const spy = vi.spyOn(app.metrics, 'incWebhookUnmatched');
  const res = await app.inject({
    method: 'POST',
    url: '/webhook/flespi',
    headers: { 'x-webhook-secret': ENV.FLESPI_WEBHOOK_SECRET },
    payload: [
      {
        ident: IDENT,
        timestamp: Math.floor(Date.now() / 1000),
        'position.latitude': 52.2,
        'position.longitude': 21,
      },
    ],
  });
  expect(res.statusCode, res.body).toBe(200);
  const matched = spy.mock.calls.length === 0;
  spy.mockRestore();
  return matched;
}

async function cleanUp() {
  const org = await prisma.organization.findUnique({ where: { slug: fixtureSlug } });
  if (org) {
    await prisma.vehicle.deleteMany({ where: { organizationId: org.id } });
    await prisma.user.deleteMany({ where: { organizationId: org.id } });
    await prisma.organization.delete({ where: { id: org.id } });
  }
  await prisma.deviceType.deleteMany({ where: { vendor: 'Integration' } });
}

export function setTypeId(value: string) {
  typeId = value;
}

export function setDeviceId(value: string) {
  deviceId = value;
}

export function registerFixtures(slug = 'test-devices-api') {
  fixtureSlug = slug;
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();
    const org = await prisma.organization.create({ data: { name: 'Devices', slug: fixtureSlug } });
    orgId = org.id;
    userId = (
      await prisma.user.create({
        data: {
          email: `${fixtureSlug}@integration.com`,
          name: 'Dev',
          role: 'ADMIN',
          organizationId: orgId,
        },
      })
    ).id;
    for (const plate of ['DEV 1', 'DEV 2']) {
      const vehicle = await prisma.vehicle.create({
        data: { name: plate, plateNumber: plate, organizationId: orgId },
      });
      vehicles.push(vehicle.id);
    }
    // As a USER this caller sees only the first vehicle; ADMIN and MANAGER ignore grants.
    await prisma.userVehicleGrant.create({
      data: { userId, vehicleId: vehicles[0]!, organizationId: orgId },
    });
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
