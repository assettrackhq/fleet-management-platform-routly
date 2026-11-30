/**
 * A custom event type in the events journal (#273), through the real webhook.
 *
 * A STATEFUL type opens an Activity under its slug and fires a point event at
 * the same moment; the journal lists the interval once and hides the event
 * behind it. Both carry the type's severity. A POINT type's event is listed on
 * its own, typed with the slug's code (`door-open` → `DOOR_OPEN`), the form
 * every reader — alert rules, point holds, reports — looks it up by.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';

import type { FastifyInstance } from 'fastify';

import { afterAll, beforeAll, describe, expect } from 'vitest';
import { installed } from '../deviceRows.js';
import { type SensorHarness, sensorIngest } from './support/sensorHarness.js';

const ENV = {
  SKIP_AUTH: 'true',
  NODE_ENV: 'test',
  REDIS_MOCK: 'false',
  CLICKHOUSE_MOCK: 'false',
  TELEMETRY_BACKEND: 'postgres',
  FLESPI_WEBHOOK_SECRET: 'stateful-event-journal-secret',
};

const saved = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]));

Object.assign(process.env, ENV);

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'itest-273-stateful-journal';

const IDENT = '359633100273273';

const T0 = Math.floor(Date.now() / 1000) - 3600;

export const STATE_SLUG = 'itest-273-door-open';

export const POINT_SLUG = 'itest-273-panic';

export const TWIN_SLUG = 'itest_273_twin';

export interface Row {
  source: string;
  type: string;
  severity: string | null;
  begin: string;
  end: string | null;
}

export let app: FastifyInstance;

export let prisma: PrismaClient;

export let orgId: string;

export let vehicleId: string;

export let rows: Row[];

const h = {} as SensorHarness;

const ingest = (offset: number, params: Record<string, unknown>) =>
  sensorIngest(h, {
    secret: ENV.FLESPI_WEBHOOK_SECRET,
    ident: IDENT,
    timestamp: T0 + offset,
    params,
  });

async function cleanUp() {
  await prisma.eventTypeConfig.deleteMany({
    where: { slug: { in: [STATE_SLUG, POINT_SLUG, TWIN_SLUG] } },
  });
  const org = await prisma.organization.findUnique({ where: { slug: SLUG } });
  if (!org) return;
  await prisma.telemetry.deleteMany({ where: { ident: IDENT } });
  await prisma.event.deleteMany({ where: { Vehicle: { organizationId: org.id } } });
  await prisma.activity.deleteMany({ where: { Vehicle: { organizationId: org.id } } });
  await prisma.vehicle.deleteMany({ where: { organizationId: org.id } });
  await prisma.organization.delete({ where: { id: org.id } });
}

export function registerFixtures() {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();

    orgId = (await prisma.organization.create({ data: { name: 'Stateful', slug: SLUG } })).id;
    Object.assign(h, { app, orgId, userId: '' });
    vehicleId = (
      await prisma.vehicle.create({
        data: {
          ...installed(orgId, { ident: IDENT }),
          name: 'Reefer',
          plateNumber: 'ST 273',
          organizationId: orgId,
        },
      })
    ).id;

    const type = (
      slug: string,
      field: string,
      stateMode: 'POINT' | 'STATEFUL',
      severity: 'HIGH' | 'CRITICAL'
    ) =>
      prisma.eventTypeConfig.create({
        data: {
          name: slug,
          slug,
          triggerType: 'THRESHOLD',
          triggerConfig: { field, operator: 'gt', value: 0 },
          stateMode,
          severity,
        },
      });
    await type(STATE_SLUG, 'door.open', 'STATEFUL', 'HIGH');
    await type(POINT_SLUG, 'panic.button', 'POINT', 'CRITICAL');
    app.eventConfig.invalidateCache();
    await app.cache.delete('device-index:v2');

    await ingest(0, { 'door.open': 0, 'panic.button': 0 });
    await ingest(60, { 'door.open': 1, 'panic.button': 0 });
    await ingest(120, { 'door.open': 1, 'panic.button': 1 });
    await ingest(180, { 'door.open': 0, 'panic.button': 0 });

    const response = await app.inject({
      method: 'GET',
      url: `/v1/events/journal?vehicleId=${vehicleId}`,
      headers: { 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' },
    });
    expect(response.statusCode, response.body).toBe(200);
    rows = response.json().data;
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
}
