/**
 * A PATCH changes what it sends and nothing else.
 *
 * Update schemas used to be `create.partial()`, and Zod 4 still fills a
 * field's default when the key is absent — so a PATCH carrying only a name
 * came out of the parse with every default of the create schema, and the
 * route wrote them over the stored values. These rename or adjust one field
 * and check the rest survived.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tripRows } from '../tripRows.js';
import { systemEventTypeId } from './eventTypeFixture.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'test-patch-keeps-fields';

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let userId: string;
let vehicleId: string;

const headers = () => ({
  'x-test-org-id': orgId,
  'x-test-user-id': userId,
  'x-test-role': 'ADMIN',
});

async function send(method: 'POST' | 'PATCH', url: string, payload: object) {
  const res = await app.inject({ method, url, headers: headers(), payload });
  expect(res.statusCode, res.body).toBeLessThan(300);
  return res.json();
}

describeIntegration('PATCH keeps the fields it did not send', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: SLUG },
      update: {},
      create: { name: 'Patch keeps fields', slug: SLUG },
    });
    orgId = org.id;
    const user = await prisma.user.upsert({
      where: { email: 'patch@integration.com' },
      update: { organizationId: orgId, role: 'ADMIN' },
      create: {
        email: 'patch@integration.com',
        name: 'Patch',
        role: 'ADMIN',
        organizationId: orgId,
      },
    });
    userId = user.id;
    const vehicle = await prisma.vehicle.create({
      data: { name: 'Patch van', plateNumber: 'PK-001', organizationId: orgId },
    });
    vehicleId = vehicle.id;
  });

  afterAll(async () => {
    if (prisma && orgId) {
      const trips = await tripRows(prisma).findMany({
        where: { vehicleId },
        select: { id: true },
      });
      await prisma.tripExpense.deleteMany({
        where: { activityId: { in: trips.map((t) => t.id) } },
      });
      await tripRows(prisma).deleteMany({ where: { vehicleId } });
      await prisma.eventAction.deleteMany({ where: { organizationId: orgId } });
      await prisma.kpiCard.deleteMany({ where: { organizationId: orgId } });
      await prisma.geofence.deleteMany({ where: { organizationId: orgId } });
      await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
      await prisma.user.deleteMany({ where: { organizationId: orgId } });
      await prisma.organization.deleteMany({ where: { id: orgId } });
    }
    if (app) await app.close();
  });

  it('renaming a geofence keeps its colour, category and alerts', async () => {
    const created = await send('POST', '/v1/geofences', {
      name: 'Depot',
      type: 'CIRCLE',
      color: '#FF0000',
      category: 'DEPOT',
      centerLat: 59.3,
      centerLon: 18.0,
      radius: 200,
      alertOnEnter: false,
      alertOnExit: false,
    });
    const updated = await send('PATCH', `/v1/geofences/${created.id}`, { name: 'Depot 2' });
    expect(updated).toMatchObject({
      name: 'Depot 2',
      color: '#FF0000',
      category: 'DEPOT',
      alertOnEnter: false,
      alertOnExit: false,
    });
  });

  it('editing a disabled event action leaves it disabled and its channels as set', async () => {
    const created = await send('POST', '/v1/event-actions', {
      name: 'Night speeding',
      eventTypeId: await systemEventTypeId(prisma, 'parked'),
      notifyInApp: false,
      notifyEmail: true,
      dedupeWindowSec: 900,
      isEnabled: false,
    });
    const updated = await send('PATCH', `/v1/event-actions/${created.id}`, {
      name: 'Night speeding 2',
    });
    expect(updated).toMatchObject({
      name: 'Night speeding 2',
      isEnabled: false,
      notifyInApp: false,
      notifyEmail: true,
      dedupeWindowSec: 900,
    });
  });

  it('renaming a KPI card keeps its place and its configuration', async () => {
    const created = await send('POST', '/v1/kpi-cards', {
      title: 'Fuel',
      config: { metric: 'fuel', viz: 'line' },
      position: 3,
    });
    const updated = await send('PATCH', `/v1/kpi-cards/${created.id}`, { title: 'Fuel used' });
    expect(updated).toMatchObject({
      title: 'Fuel used',
      position: 3,
      config: { metric: 'fuel', viz: 'line' },
    });
  });

  it('correcting an expense amount keeps its currency', async () => {
    const trip = await tripRows(prisma).create({
      data: {
        organizationId: orgId,
        vehicleId,
        startTime: new Date(Date.now() - 3_600_000),
        endTime: new Date(),
        distance: 10,
        duration: 1800,
        maxSpeed: 70,
        avgSpeed: 35,
      },
    });
    const created = await send('POST', `/v1/trips/${trip.id}/expenses`, {
      type: 'TOLL',
      amount: 25,
      currency: 'SEK',
    });
    const updated = await send('PATCH', `/v1/trips/${trip.id}/expenses/${created.id}`, {
      amount: 30,
    });
    expect(updated).toMatchObject({ amount: 30, currency: 'SEK' });
  });
});
