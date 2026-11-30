/**
 * An event-type write reaches the next evaluation at once (#277), here and on
 * every other instance, instead of after the EventConfigService cache's 60 s
 * TTL. Nothing in this file clears a cache by hand: the cache is warm before
 * every write, and each write goes through `/v1/admin/event-types` like Event
 * setup's. `other` stands in for a second instance — its own cache, told only
 * over real Redis.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import { eventTypeOfSlug } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EventConfigService } from '../../services/events/EventConfigService.js';
import { listenForEventConfigChanges } from '../../services/events/eventConfigInvalidation.js';
import { installed } from '../deviceRows.js';
import { eventSetupPayload, TRIGGER_CASES, type TriggerCase } from './support/triggerCases.js';

const ENV = {
  SKIP_AUTH: 'true',
  NODE_ENV: 'test',
  REDIS_MOCK: 'false',
  CLICKHOUSE_MOCK: 'false',
  TELEMETRY_BACKEND: 'postgres',
  FLESPI_WEBHOOK_SECRET: 'event-config-invalidation-secret',
};
const saved = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]));
Object.assign(process.env, ENV);

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'itest-277-config-cache';
const TYPE = eventTypeOfSlug(SLUG);
const FIELD = 'itest.cache';
const IDENT = '359633100277277';
const T0 = Math.floor(Date.now() / 1000) - 7200;
const THRESHOLD = TRIGGER_CASES.find((c) => c.triggerType === 'THRESHOLD') as TriggerCase;

let app: FastifyInstance;
let prisma: PrismaClient;
let other: EventConfigService;
let stopOther: (() => Promise<void>) | null = null;
let orgId: string;
let vehicleId: string;
let typeId: string;
let batch = 0;

const admin = () => ({ 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' });
const threshold = (value: number) => ({ field: FIELD, operator: 'gt', value, unit: 'km/h' });

/** One webhook batch, 30 s apart, each batch later than the last. Returns its events' offsets. */
async function ingest(values: number[]): Promise<number[]> {
  const start = T0 + batch++ * 600;
  const payload = values.map((value, step) => ({
    ident: IDENT,
    timestamp: start + step * 30,
    'position.latitude': 10 + step * 0.0001,
    'position.longitude': 10,
    [FIELD]: value,
  }));
  const res = await app.inject({
    method: 'POST',
    url: '/webhook/flespi',
    headers: { 'x-webhook-secret': ENV.FLESPI_WEBHOOK_SECRET },
    payload,
  });
  expect(res.statusCode, res.body).toBe(200);
  const events = await prisma.event.findMany({
    where: { vehicleId, type: TYPE, timestamp: { gte: new Date(start * 1000) } },
    orderBy: { timestamp: 'asc' },
  });
  return events.map((event) => event.timestamp.getTime() / 1000 - start);
}

async function write(method: 'POST' | 'PATCH' | 'DELETE', payload?: object) {
  const url = method === 'POST' ? '/v1/admin/event-types' : `/v1/admin/event-types/${typeId}`;
  const res = await app.inject({ method, url, headers: admin(), payload });
  expect(res.statusCode, res.body).toBeLessThan(300);
  return res;
}

/** What the other instance evaluates with, once its Redis message has landed (well inside the TTL). */
async function otherSees(predicate: (value: number | null) => boolean): Promise<boolean> {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const type = await other.getEventType(SLUG);
    const value = type ? Number(type.triggerConfig.value) : null;
    if (predicate(value)) return true;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return false;
}

/** Both caches warm, so a stale read would be served from them. */
async function warm() {
  await app.eventConfig.getAllEventTypes();
  await other.getAllEventTypes();
}

async function cleanUp() {
  await prisma.eventTypeConfig.deleteMany({ where: { slug: SLUG } });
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

describeIntegration(
  'Event-type writes reach the next evaluation without waiting for the TTL',
  () => {
    beforeAll(async () => {
      const { buildApp } = await import('../../app.js');
      app = await buildApp({ logger: false });
      await app.ready();
      prisma = app.prisma;
      await cleanUp();

      orgId = (await prisma.organization.create({ data: { name: 'Cache', slug: SLUG } })).id;
      vehicleId = (
        await prisma.vehicle.create({
          data: {
            ...installed(orgId, { ident: IDENT }),
            name: 'Cache',
            plateNumber: 'CFG 277',
            organizationId: orgId,
          },
        })
      ).id;
      await app.cache.delete('device-index:v2');

      other = new EventConfigService(prisma);
      stopOther = await listenForEventConfigChanges(app, other);
      expect(stopOther).not.toBeNull();
    });

    afterAll(async () => {
      if (prisma) await cleanUp();
      await stopOther?.();
      await app?.close();
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    });

    it('a created type fires on the very next batch', async () => {
      await warm();
      const res = await write('POST', {
        ...eventSetupPayload(THRESHOLD, ''),
        name: SLUG,
        slug: SLUG,
        triggerConfig: threshold(90),
      });
      typeId = (JSON.parse(res.body) as { id: string }).id;

      expect(await ingest([80, 90, 100])).toEqual([60]);
      expect(await otherSees((value) => value === 90)).toBe(true);
    });

    it('an edited trigger is evaluated with its new config', async () => {
      await warm();
      await write('PATCH', { triggerConfig: threshold(70) });

      expect(await ingest([60, 80])).toEqual([30]);
      expect(await otherSees((value) => value === 70)).toBe(true);
    });

    it('a disabled type stops firing, and fires again once enabled', async () => {
      await warm();
      await write('PATCH', { isActive: false });
      expect(await ingest([100])).toEqual([]);
      expect(await otherSees((value) => value === null)).toBe(true);

      await warm();
      await write('PATCH', { isActive: true });
      expect(await ingest([100])).toEqual([0]);
      expect(await otherSees((value) => value === 70)).toBe(true);
    });

    it('a deleted type stops firing', async () => {
      await warm();
      await write('DELETE');

      expect(await ingest([100])).toEqual([]);
      expect(await otherSees((value) => value === null)).toBe(true);
    });
  }
);
