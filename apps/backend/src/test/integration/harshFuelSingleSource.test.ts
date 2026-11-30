/**
 * One harsh manoeuvre, one fill and one drain are each stored once (#288),
 * through the real Flespi webhook, with both producers live: the harsh and fuel
 * calculators, and the trigger engine over the seeded `harsh_*` / `fuel_*`
 * rows. The tracker here also reports an accelerometer under the parameter
 * names the seeded thresholds read — the case where, as triggers, those rows
 * would store each event a second time under the calculator's own type.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { installed } from '../deviceRows.js';

const ENV = {
  SKIP_AUTH: 'true',
  NODE_ENV: 'test',
  REDIS_MOCK: 'false',
  CLICKHOUSE_MOCK: 'false',
  TELEMETRY_BACKEND: 'postgres',
  FLESPI_WEBHOOK_SECRET: 'harsh-fuel-single-source-secret',
};
const saved = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]));
Object.assign(process.env, ENV);

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'itest-288-harsh-fuel-source';
const IDENT = '359633100288288';
const T0 = Math.floor(Date.now() / 1000) - 3600;

/** Standing, two minutes apart: a 60 L fill, a while full, then 60 L gone at once. */
const FUEL = [100, 100, 100, 100, 100, 100, 160, 160, 160, 160, 160, 160, 100, 100];
const FUEL_END = T0 + FUEL.length * 120;
/** Then off, four seconds apart: away hard, a sharp turn, a hard stop. */
const HARSH: Array<[number, number, Record<string, number>]> = [
  [20, 0, {}],
  [60, 0, { acceleration: 2.8 }],
  [60, 60, { lateral_acceleration: 4.4 }],
  [10, 60, { deceleration: 3.5 }],
];

let app: FastifyInstance;
let prisma: PrismaClient;

async function cleanUp() {
  const org = await prisma.organization.findUnique({ where: { slug: SLUG } });
  if (!org) return;
  const vehicles = await prisma.vehicle.findMany({ where: { organizationId: org.id } });
  const ids = vehicles.map((vehicle) => vehicle.id);
  await prisma.event.deleteMany({ where: { vehicleId: { in: ids } } });
  await prisma.activity.deleteMany({ where: { vehicleId: { in: ids } } });
  await prisma.telemetry.deleteMany({ where: { ident: IDENT } });
  await prisma.vehicle.deleteMany({ where: { organizationId: org.id } });
  await prisma.organization.delete({ where: { id: org.id } });
}

function drive() {
  const fuel = FUEL.map((litres, step) => ({
    ident: IDENT,
    timestamp: T0 + step * 120,
    'position.latitude': 50,
    'position.longitude': 20,
    'position.speed': 0,
    'fuel.volume': litres,
  }));
  const harsh = HARSH.map(([speed, direction, accelerometer], step) => ({
    ident: IDENT,
    timestamp: FUEL_END + step * 4,
    'position.latitude': 50 + step * 0.0002,
    'position.longitude': 20,
    'position.speed': speed,
    'position.direction': direction,
    ...accelerometer,
  }));
  return [...fuel, ...harsh];
}

describeIntegration('One harsh manoeuvre, one fill, one drain (#288)', () => {
  let vehicleId: string;

  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();
    const { seedEventCategories } = await import('../../../prisma/seed/eventCategories.js');
    await seedEventCategories(prisma);
    app.eventConfig.invalidateCache();

    const orgId = (await prisma.organization.create({ data: { name: 'Source', slug: SLUG } })).id;
    vehicleId = (
      await prisma.vehicle.create({
        data: {
          ...installed(orgId, { ident: IDENT }),
          name: 'Source',
          plateNumber: 'HF 288',
          organizationId: orgId,
        },
      })
    ).id;
    await app.cache.delete('device-index:v2');

    // One batch, as Flespi flushes a buffered drive: both producers see every
    // pair of consecutive readings.
    const res = await app.inject({
      method: 'POST',
      url: '/webhook/flespi',
      headers: { 'x-webhook-secret': ENV.FLESPI_WEBHOOK_SECRET },
      payload: drive(),
    });
    expect(res.statusCode, res.body).toBe(200);
  });

  afterAll(async () => {
    if (prisma) await cleanUp();
    await app?.close();
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  async function stored(type: string) {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const count = await prisma.event.count({ where: { vehicleId, type } });
      if (count > 0) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    // Whatever was going to land has had its chance; count once more.
    await new Promise((resolve) => setTimeout(resolve, 300));
    return prisma.event.findMany({ where: { vehicleId, type } });
  }

  it.each([
    ['FUEL_FILL', T0 + 6 * 120],
    ['FUEL_DRAIN', T0 + 12 * 120],
    ['HARSH_ACCELERATION', FUEL_END + 4],
    ['HARSH_CORNERING', FUEL_END + 8],
    ['HARSH_BRAKING', FUEL_END + 12],
  ] as const)('stores one %s, from the calculator', async (type, at) => {
    const events = await stored(type);

    expect(events).toHaveLength(1);
    expect(events[0]?.timestamp.getTime()).toBe(at * 1000);
    // The calculator's payload, not the trigger engine's (`eventTypeId`).
    expect(events[0]?.data).not.toHaveProperty('eventTypeId');
  });
});
