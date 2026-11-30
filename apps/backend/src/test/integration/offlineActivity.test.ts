/**
 * Offline as an Activity: the scheduled evaluation opens it, an alert rule on
 * the `offline` event type fires on it, and the vehicle's next message through
 * the real webhook closes it. Telemetry in Postgres, Redis real.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { NormalizedMessage } from '../../types/index.js';
import { installed } from '../deviceRows.js';
import { tripRows } from '../tripRows.js';
import { systemEventTypeId } from './eventTypeFixture.js';

const ENV = {
  SKIP_AUTH: 'true',
  NODE_ENV: 'test',
  REDIS_MOCK: 'false',
  CLICKHOUSE_MOCK: 'false',
  TELEMETRY_BACKEND: 'postgres',
  GENERIC_WEBHOOK_SECRET: 'offline-activity-secret',
};
Object.assign(process.env, ENV);

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'test-offline-activity';
const IDENTS = [
  'offline-truck',
  'offline-trailer',
  'offline-van',
  'offline-unborn',
  'offline-dead',
];
const MIN = 60_000;

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
const ids: Record<string, string> = {};
const now = new Date();
const ago = (minutes: number) => new Date(now.getTime() - minutes * MIN);

function point(ident: string, timestamp: Date) {
  return {
    ident,
    timestamp,
    lat: 59.33,
    lon: 18.06,
    speed: 0,
    course: 0,
    ignition: false,
    altitude: 0,
    satellites: 9,
    hdop: 1,
  } as unknown as NormalizedMessage;
}

async function offlineRows() {
  return prisma.activity.findMany({
    where: { type: 'offline', Vehicle: { organizationId: orgId } },
    orderBy: { begin: 'asc' },
  });
}

async function cleanUp() {
  const org = await prisma.organization.findUnique({ where: { slug: SLUG } });
  await prisma.$executeRaw`DELETE FROM telemetry WHERE ident = ANY(${IDENTS})`;
  if (!org) return;
  await prisma.alert.deleteMany({ where: { organizationId: org.id } });
  await prisma.eventAction.deleteMany({ where: { organizationId: org.id } });
  await prisma.event.deleteMany({ where: { Vehicle: { organizationId: org.id } } });
  await prisma.activity.deleteMany({ where: { Vehicle: { organizationId: org.id } } });
  await tripRows(prisma).deleteMany({ where: { Vehicle: { organizationId: org.id } } });
  await prisma.vehicle.deleteMany({ where: { organizationId: org.id } });
  await prisma.orgSetting.deleteMany({ where: { organizationId: org.id } });
  await prisma.organization.delete({ where: { id: org.id } });
}

describeIntegration('Offline Activity', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();

    orgId = (await prisma.organization.create({ data: { name: 'Offline', slug: SLUG } })).id;
    // The fleet's own threshold, which the read path also uses: 15 minutes.
    const { setOfflineThresholdMinutes } = await import('../../services/settings.js');
    await setOfflineThresholdMinutes(app, 15, orgId);

    const make = async (ident: string, assetClass: 'POWERED' | 'UNPOWERED' = 'POWERED') => {
      const vehicle = await prisma.vehicle.create({
        data: {
          ...installed(orgId, { ident }),
          name: ident,
          plateNumber: ident,
          assetClass,
          organizationId: orgId,
        },
      });
      ids[ident] = vehicle.id;
    };
    await make('offline-truck');
    await make('offline-trailer', 'UNPOWERED');
    await make('offline-van');
    await make('offline-unborn');
    await make('offline-dead');
    // Seeded past the API, so drop ingest's device index the way the vehicle
    // routes do: it is one Redis key shared with every other file in the run,
    // and a snapshot cached before these rows existed leaves the webhook below
    // unmatched for up to its TTL.
    await app.cache.delete('device-index:v2');

    await app.telemetry.insertBatch([
      point('offline-truck', ago(20)),
      point('offline-trailer', ago(22)),
      // Dead for three days: a row, but no alert — the silence is old news.
      point('offline-dead', ago(3 * 24 * 60)),
      // Silent for longer than the 10-minute default, not the fleet's 15.
      point('offline-van', ago(12)),
    ]);

    await prisma.eventAction.create({
      data: {
        organizationId: orgId,
        name: 'Went offline',
        eventTypeId: await systemEventTypeId(prisma, 'offline'),
      },
    });
  });

  afterAll(async () => {
    if (prisma) await cleanUp();
    if (app) await app.close();
  });

  it('opens one row per silent vehicle, dated to its last message, even run twice at once', async () => {
    await Promise.all([app.runOfflineMonitor(now), app.runOfflineMonitor(now)]);

    const rows = await offlineRows();
    expect(rows.map((row) => [row.vehicleId, row.begin.getTime(), row.end])).toEqual([
      [ids['offline-dead'], ago(3 * 24 * 60).getTime(), null],
      [ids['offline-trailer'], ago(22).getTime(), null],
      [ids['offline-truck'], ago(20).getTime(), null],
    ]);
  });

  it('fires an alert rule on the offline type, once per recent opening', async () => {
    await app.runOfflineMonitor(now);

    const alerts = await prisma.alert.findMany({
      where: { organizationId: orgId },
      orderBy: { timestamp: 'asc' },
    });
    expect(alerts.map((alert) => [alert.vehicleId, alert.type, alert.title])).toEqual([
      [ids['offline-trailer'], 'OFFLINE_START', 'Offline: offline-trailer'],
      [ids['offline-truck'], 'OFFLINE_START', 'Offline: offline-truck'],
    ]);
    expect(alerts[0]?.message).toBe('No data for more than 15 min');
    expect(await offlineRows()).toHaveLength(3);
  });

  it("closes on the vehicle's next message, and stays closed", async () => {
    const at = new Date();
    const response = await app.inject({
      method: 'POST',
      url: '/webhook/generic',
      headers: { 'x-webhook-secret': ENV.GENERIC_WEBHOOK_SECRET },
      payload: [
        { ident: 'offline-truck', timestamp: at.toISOString(), latitude: 59.33, longitude: 18.06 },
      ],
    });
    expect(response.statusCode).toBeLessThan(300);

    const truck = (await offlineRows()).find((row) => row.vehicleId === ids['offline-truck']);
    expect(truck?.end?.getTime()).toBe(at.getTime());
    const trailer = (await offlineRows()).find((row) => row.vehicleId === ids['offline-trailer']);
    expect(trailer?.end).toBeNull();

    await app.runOfflineMonitor(new Date(at.getTime() + MIN));
    expect(await offlineRows()).toHaveLength(3);
  });
});
