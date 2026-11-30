import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect } from 'vitest';
import { AlertPipeline } from '../../services/alerts/AlertPipeline.js';
import { systemEventTypeId } from './eventTypeFixture.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

export const DEPOT_POSITION = { lat: 59.33, lon: 18.06 };
export const FAR_AWAY = { lat: -33.86, lon: 151.2 };

export interface AlertsContext {
  app: FastifyInstance;
  prisma: PrismaClient;
  key: string;
  orgId: string;
  userId: string;
  truckId: string;
  vanId: string;
  northGroupId: string;
  depotId: string;
  speedingId: string;
  authHeaders: () => Record<string, string>;
  raise: (
    overrides?: Partial<Parameters<AlertPipeline['process']>[0][0]>
  ) => ReturnType<AlertPipeline['process']>;
  createRule: (overrides?: Record<string, unknown>) => Promise<{ id: string }>;
}

/** Registers the shared setup for one alerts part file; `key` keeps parts apart in the database. */
export function useAlertsFixture(key: string): AlertsContext {
  const ctx = {} as AlertsContext;
  ctx.key = key;
  ctx.authHeaders = () => ({
    'x-test-org-id': ctx.orgId,
    'x-test-user-id': ctx.userId,
    'x-test-role': 'ADMIN',
  });
  ctx.raise = async (overrides = {}) =>
    new AlertPipeline(ctx.app).process([
      {
        id: `evt-${Math.round(performance.now() * 1000)}`,
        vehicleId: ctx.truckId,
        type: 'SPEEDING_END',
        timestamp: new Date('2026-08-26T10:00:00Z'),
        ...DEPOT_POSITION,
        data: {},
        ...overrides,
      },
    ]);
  ctx.createRule = async (overrides = {}) => {
    const response = await ctx.app.inject({
      method: 'POST',
      url: '/v1/event-actions',
      headers: ctx.authHeaders(),
      payload: {
        name: 'Speeding',
        eventTypeId: ctx.speedingId,
        trigger: 'END',
        notifyInApp: true,
        ...overrides,
      },
    });
    expect(response.statusCode).toBe(201);
    return response.json();
  };

  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    ctx.app = await buildApp({ logger: false });
    await ctx.app.ready();
    ctx.prisma = ctx.app.prisma;
    const { prisma } = ctx;

    const org = await prisma.organization.upsert({
      where: { slug: `test-alerts-${key}` },
      update: {},
      create: { name: 'Test Alerts Org', slug: `test-alerts-${key}` },
    });
    ctx.orgId = org.id;

    const user = await prisma.user.upsert({
      where: { email: `test-alerts-${key}@integration.com` },
      update: { organizationId: ctx.orgId },
      create: {
        email: `test-alerts-${key}@integration.com`,
        name: 'Test Alerts User',
        role: 'ADMIN',
        organizationId: ctx.orgId,
      },
    });
    ctx.userId = user.id;

    const north = await prisma.group.create({ data: { name: 'North', organizationId: ctx.orgId } });
    ctx.northGroupId = north.id;

    const truck = await prisma.vehicle.create({
      data: { name: 'Truck', plateNumber: 'TRK-1', organizationId: ctx.orgId, groupId: north.id },
    });
    ctx.truckId = truck.id;

    const van = await prisma.vehicle.create({
      data: { name: 'Van', plateNumber: 'VAN-1', organizationId: ctx.orgId },
    });
    ctx.vanId = van.id;

    const depot = await prisma.geofence.create({
      data: {
        name: 'Depot',
        organizationId: ctx.orgId,
        type: 'CIRCLE',
        centerLat: DEPOT_POSITION.lat,
        centerLon: DEPOT_POSITION.lon,
        radius: 300,
      },
    });
    ctx.depotId = depot.id;

    ctx.speedingId = await systemEventTypeId(prisma, 'speeding');
  });

  afterAll(async () => {
    const { prisma, orgId } = ctx;
    await prisma.alert.deleteMany({ where: { organizationId: orgId } });
    await prisma.eventAction.deleteMany({ where: { organizationId: orgId } });
    await prisma.geofence.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.group.deleteMany({ where: { organizationId: orgId } });
    await ctx.app.close();
  });

  beforeEach(async () => {
    await ctx.prisma.alert.deleteMany({ where: { organizationId: ctx.orgId } });
    await ctx.prisma.eventAction.deleteMany({ where: { organizationId: ctx.orgId } });
  });

  return ctx;
}
