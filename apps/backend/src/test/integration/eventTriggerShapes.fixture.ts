import type { PrismaClient } from '@prisma/client';

import { eventTypeOfSlug } from '@routly/shared';

import type { FastifyInstance } from 'fastify';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { installed } from '../deviceRows.js';
import { eventSetupPayload, TRIGGER_CASES, type TriggerCase } from './support/triggerCases.js';

const ENV = {
  SKIP_AUTH: 'true',
  NODE_ENV: 'test',
  REDIS_MOCK: 'false',
  CLICKHOUSE_MOCK: 'false',
  TELEMETRY_BACKEND: 'postgres',
  FLESPI_WEBHOOK_SECRET: 'event-trigger-shapes-secret',
};

const saved = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]));

Object.assign(process.env, ENV);

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'itest-event-trigger-shapes';

const NO_DESCRIPTION = 'itest-276-no-description';

const INACTIVE = 'itest-281-inactive';

const IDENT = '359633100272272';

const T0 = Math.floor(Date.now() / 1000) - 7200;

const ZONE = { lat: 50, lon: 20 };

export let app: FastifyInstance;

export let prisma: PrismaClient;

let orgId: string;

let vehicleId: string;

let geofenceId: string;

export const admin = () => ({ 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' });

const startOf = (index: number) => T0 + index * 600;

export const setupPayload = (c: TriggerCase) => eventSetupPayload(c, geofenceId);

async function ingest(c: TriggerCase, index: number) {
  const payload = c.messages.map((message, step) => ({
    ident: IDENT,
    timestamp: startOf(index) + message.at,
    'position.latitude': (message.inside ? ZONE.lat : 10 + index) + step * 0.0001,
    'position.longitude': message.inside ? ZONE.lon : 10,
    ...message.params,
  }));
  const res = await app.inject({
    method: 'POST',
    url: '/webhook/flespi',
    headers: { 'x-webhook-secret': ENV.FLESPI_WEBHOOK_SECRET },
    payload,
  });
  expect(res.statusCode, res.body).toBe(200);
}

async function firedAt(c: TriggerCase, index: number, expected: number) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const events = await prisma.event.findMany({
      where: { vehicleId, type: eventTypeOfSlug(c.slug) },
      orderBy: { timestamp: 'asc' },
    });
    if (events.length >= expected || attempt === 19) {
      return events.map((event) => event.timestamp.getTime() / 1000 - startOf(index));
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return [];
}

async function cleanUp() {
  const slugs = [...TRIGGER_CASES.map((c) => c.slug), NO_DESCRIPTION, INACTIVE];
  await prisma.eventTypeConfig.deleteMany({ where: { slug: { in: slugs } } });
  const org = await prisma.organization.findUnique({ where: { slug: SLUG } });
  if (!org) return;
  const vehicles = await prisma.vehicle.findMany({ where: { organizationId: org.id } });
  const ids = vehicles.map((vehicle) => vehicle.id);
  await prisma.event.deleteMany({ where: { vehicleId: { in: ids } } });
  await prisma.activity.deleteMany({ where: { vehicleId: { in: ids } } });
  await prisma.telemetry.deleteMany({ where: { ident: IDENT } });
  await prisma.geofence.deleteMany({ where: { organizationId: org.id } });
  await prisma.sensor.deleteMany({ where: { organizationId: org.id } });
  await prisma.vehicle.deleteMany({ where: { organizationId: org.id } });
  await prisma.organization.delete({ where: { id: org.id } });
}

const created = new Map<string, { status: number; body: string }>();

export function registerFixtures() {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();

    orgId = (await prisma.organization.create({ data: { name: 'Shapes', slug: SLUG } })).id;
    vehicleId = (
      await prisma.vehicle.create({
        data: {
          ...installed(orgId, { ident: IDENT }),
          name: 'Shapes',
          plateNumber: 'TRG 272',
          organizationId: orgId,
        },
      })
    ).id;
    await prisma.sensor.create({
      data: {
        type: 'temperature',
        name: 'Reefer',
        parameter: 'itest.reefer',
        organizationId: orgId,
        vehicleId,
      },
    });
    geofenceId = (
      await prisma.geofence.create({
        data: {
          name: 'Depot',
          type: 'CIRCLE',
          centerLat: ZONE.lat,
          centerLon: ZONE.lon,
          radius: 500,
          applyToAll: true,
          organizationId: orgId,
        },
      })
    ).id;

    for (const c of TRIGGER_CASES) {
      const res = await app.inject({
        method: 'POST',
        url: '/v1/admin/event-types',
        headers: admin(),
        payload: setupPayload(c),
      });
      created.set(c.slug, { status: res.statusCode, body: res.body });
    }
    app.eventConfig.invalidateCache();
    await app.cache.delete('device-index:v2');
    await app.cache.delete('sensor-types:v1');
    await app.cache.delete('sensor-definitions:v2');

    for (const [index, c] of TRIGGER_CASES.entries()) await ingest(c, index);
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

  it.each(TRIGGER_CASES.map((c, index) => [c.triggerType, c.slug, index] as const))(
    '%s (%s) fires where its condition holds and nowhere else',
    async (_type, slug, index) => {
      const c = TRIGGER_CASES[index] as TriggerCase;
      const save = created.get(slug);
      expect(save?.status, save?.body).toBe(201);
      expect(await firedAt(c, index, c.fires.length)).toEqual(c.fires);
    }
  );

  // Event setup's General tab sends an empty description as null (#276) and an
  // unchecked Active box as false (#281); both must be stored as sent.
  it.each([
    ['an empty description (#276)', NO_DESCRIPTION, { description: null }],
    ['Active unchecked (#281)', INACTIVE, { isActive: false }],
  ] as const)('creates a type with %s as sent', async (_name, slug, fields) => {
    const threshold = TRIGGER_CASES.find((c) => c.triggerType === 'THRESHOLD') as TriggerCase;
    const res = await app.inject({
      method: 'POST',
      url: '/v1/admin/event-types',
      headers: admin(),
      payload: { ...setupPayload(threshold), slug, ...fields },
    });
    expect(res.statusCode, res.body).toBe(201);
    expect(await prisma.eventTypeConfig.findUnique({ where: { slug } })).toMatchObject(fields);
  });
}
