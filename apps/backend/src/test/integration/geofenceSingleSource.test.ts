/**
 * One geofence crossing is stored as one entry and one exit (#279), through
 * the real Flespi webhook, with both producers live: the geofence calculator,
 * and the trigger engine over the seeded `geofence_enter` / `geofence_exit`
 * rows. Those rows are given the zone here — the case the issue feared, where
 * as triggers they would store the crossing a second time under the
 * calculator's own type.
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
  FLESPI_WEBHOOK_SECRET: 'geofence-single-source-secret',
};
const saved = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]));
Object.assign(process.env, ENV);

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'itest-279-geofence-source';
const IDENT = '359633100279279';
const SEEDED = ['geofence_enter', 'geofence_exit'];
const T0 = Math.floor(Date.now() / 1000) - 3600;
const ZONE = { lat: 50, lon: 20 };
/** Outside, in, still in, out again: one crossing each way. */
const DRIVE = [false, true, true, false];

let app: FastifyInstance;
let prisma: PrismaClient;

async function cleanUp() {
  const org = await prisma.organization.findUnique({ where: { slug: SLUG } });
  if (!org) return;
  const vehicles = await prisma.vehicle.findMany({ where: { organizationId: org.id } });
  const ids = vehicles.map((vehicle) => vehicle.id);
  await prisma.event.deleteMany({ where: { vehicleId: { in: ids } } });
  await prisma.telemetry.deleteMany({ where: { ident: IDENT } });
  await prisma.geofence.deleteMany({ where: { organizationId: org.id } });
  await prisma.vehicle.deleteMany({ where: { organizationId: org.id } });
  await prisma.organization.delete({ where: { id: org.id } });
}

describeIntegration('One geofence crossing (#279)', () => {
  let vehicleId: string;

  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();
    const { seedEventCategories } = await import('../../../prisma/seed/eventCategories.js');
    await seedEventCategories(prisma);

    const orgId = (await prisma.organization.create({ data: { name: 'Source', slug: SLUG } })).id;
    vehicleId = (
      await prisma.vehicle.create({
        data: {
          ...installed(orgId, { ident: IDENT }),
          name: 'Source',
          plateNumber: 'GEO 279',
          organizationId: orgId,
        },
      })
    ).id;
    const geofence = await prisma.geofence.create({
      data: {
        name: 'Depot',
        type: 'CIRCLE',
        centerLat: ZONE.lat,
        centerLon: ZONE.lon,
        radius: 500,
        applyToAll: true,
        organizationId: orgId,
      },
    });
    // Straight to the database: the API refuses a trigger on a system type.
    await prisma.eventTypeConfig.updateMany({
      where: { slug: { in: SEEDED } },
      data: { triggerConfig: { geofenceId: geofence.id, mode: 'inside' } },
    });
    await prisma.eventTypeConfig.update({
      where: { slug: 'geofence_exit' },
      data: { triggerConfig: { geofenceId: geofence.id, mode: 'outside' } },
    });
    app.eventConfig.invalidateCache();
    await app.cache.delete('device-index:v2');

    // One message per webhook call, as a tracker reports a drive.
    for (const [step, inside] of DRIVE.entries()) {
      const res = await app.inject({
        method: 'POST',
        url: '/webhook/flespi',
        headers: { 'x-webhook-secret': ENV.FLESPI_WEBHOOK_SECRET },
        payload: [
          {
            ident: IDENT,
            timestamp: T0 + step * 300,
            'position.latitude': (inside ? ZONE.lat : 10) + step * 0.0001,
            'position.longitude': inside ? ZONE.lon : 10,
            'position.speed': 30,
          },
        ],
      });
      expect(res.statusCode, res.body).toBe(200);
    }
  });

  afterAll(async () => {
    if (prisma) {
      await cleanUp();
      await prisma.eventTypeConfig.updateMany({
        where: { slug: { in: SEEDED } },
        data: { triggerConfig: {} },
      });
    }
    app?.eventConfig.invalidateCache();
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
    ['GEOFENCE_ENTER', 1],
    ['GEOFENCE_EXIT', 3],
  ] as const)('stores one %s, from the calculator', async (type, step) => {
    const events = await stored(type);

    expect(events).toHaveLength(1);
    expect(events[0]?.timestamp.getTime()).toBe((T0 + step * 300) * 1000);
    // The calculator's payload, not the trigger engine's (`mode`, `eventTypeId`).
    expect(events[0]?.data).not.toHaveProperty('eventTypeId');
  });
});
