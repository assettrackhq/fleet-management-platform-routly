/**
 * `?flag=false` means false on the routes whose flags were a multi-line
 * `z.coerce.boolean()` (#184). Fuel events had no Ajv querystring in front, so
 * `suddenOnly=false` reached Zod as text and filtered to sudden drains only.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'test-query-booleans';
const INACTIVE_TYPE = 'itest-query-boolean-off';
const FROM = '2026-01-01T00:00:00.000Z';
const TO = '2026-01-31T00:00:00.000Z';

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let vehicleId: string;

const headers = () => ({
  'x-test-org-id': orgId,
  'x-test-user-id': 'query-booleans',
  'x-test-role': 'ADMIN',
});

async function get(url: string) {
  const res = await app.inject({ method: 'GET', url, headers: headers() });
  expect(res.statusCode).toBe(200);
  return res.json();
}

describeIntegration('Query flags read "false" as false', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: SLUG },
      update: {},
      create: { name: 'Query Booleans', slug: SLUG },
    });
    orgId = org.id;
    const vehicle = await prisma.vehicle.create({
      data: { name: 'Flag van', plateNumber: 'QB-001', organizationId: orgId },
    });
    vehicleId = vehicle.id;
    await prisma.event.createMany({
      data: (['sudden', 'gradual'] as const).map((drainType, index) => ({
        organizationId: orgId,
        vehicleId,
        type: 'FUEL_DRAIN',
        timestamp: new Date(`2026-01-1${index}T12:00:00.000Z`),
        value: 20,
        data: { drainAmount: 20, drainType },
      })),
    });

    await prisma.eventTypeConfig.create({
      data: {
        name: 'Query boolean off',
        slug: INACTIVE_TYPE,
        triggerType: 'THRESHOLD',
        triggerConfig: {},
        isActive: false,
      },
    });
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.eventTypeConfig.deleteMany({ where: { slug: INACTIVE_TYPE } });
      await prisma.event.deleteMany({ where: { vehicleId } });
      await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
      await prisma.organization.deleteMany({ where: { id: orgId } });
    }
    if (app) await app.close();
  });

  it('GET /v1/fuel/events?suddenOnly=false lists gradual drains too', async () => {
    const base = `/v1/fuel/events?from=${FROM}&to=${TO}&vehicleId=${vehicleId}`;

    expect((await get(`${base}&suddenOnly=true`)).pagination.total).toBe(1);
    expect((await get(`${base}&suddenOnly=false`)).pagination.total).toBe(2);
    expect((await get(base)).pagination.total).toBe(2);
  });

  it('GET /v1/admin/event-types?isActive=false lists only disabled types', async () => {
    const off = (await get('/v1/admin/event-types?isActive=false')).data as {
      slug: string;
      isActive: boolean;
    }[];
    const on = (await get('/v1/admin/event-types?isActive=true')).data as { slug: string }[];

    expect(off.map((row) => row.slug)).toContain(INACTIVE_TYPE);
    expect(off.every((row) => row.isActive === false)).toBe(true);
    expect(on.map((row) => row.slug)).not.toContain(INACTIVE_TYPE);
  });

  it('GET /v1/event-types lists enabled types unless isActive=false', async () => {
    const slugs = async (query: string) =>
      ((await get(`/v1/event-types${query}`)).data as { slug: string }[]).map((row) => row.slug);

    expect(await slugs('?isActive=false')).toContain(INACTIVE_TYPE);
    expect(await slugs('')).not.toContain(INACTIVE_TYPE);
  });

  it('GET /v1/vehicles/:id/track accepts sampling=false', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/v1/vehicles/${vehicleId}/track?from=${FROM}&to=${TO}&sampling=false`,
      headers: headers(),
    });
    expect(res.statusCode).toBe(200);
  });
});
