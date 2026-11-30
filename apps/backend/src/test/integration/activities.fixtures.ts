import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

export const at = (iso: string) => new Date(iso);

/** The response body type is whatever `inject().json()` yields, so the cases read it untyped. */
const makeGet = (ctx: { app: FastifyInstance; headers: () => Record<string, string> }) =>
  async function get(url: string) {
    const response = await ctx.app.inject({ method: 'GET', url, headers: ctx.headers() });
    expect(response.statusCode).toBe(200);
    return response.json();
  };

export interface ActivitiesContext {
  app: FastifyInstance;
  prisma: PrismaClient;
  orgId: string;
  northId: string;
  truckId: string;
  vanId: string;
  depotId: string;
  headers: () => Record<string, string>;
  get: ReturnType<typeof makeGet>;
}

/** Registers the shared setup for one activities part file; `key` keeps parts apart in the database. */
export function useActivitiesFixture(key: string): ActivitiesContext {
  const ctx = {} as ActivitiesContext;
  ctx.headers = () => ({ 'x-test-org-id': ctx.orgId, 'x-test-role': 'ADMIN' });
  ctx.get = makeGet(ctx);

  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    ctx.app = await buildApp({ logger: false });
    await ctx.app.ready();
    ctx.prisma = ctx.app.prisma;

    const org = await ctx.prisma.organization.upsert({
      where: { slug: `test-activities-${key}` },
      update: {},
      create: { name: 'Activities', slug: `test-activities-${key}` },
    });
    ctx.orgId = org.id;

    const north = await ctx.prisma.group.create({
      data: { name: 'North', organizationId: ctx.orgId },
    });
    ctx.northId = north.id;
    // A child, so a filter on the parent has to reach through it.
    const depot = await ctx.prisma.group.create({
      data: { name: 'North depot', organizationId: ctx.orgId, parentId: north.id },
    });

    ctx.truckId = (
      await ctx.prisma.vehicle.create({
        data: { name: 'Truck', plateNumber: 'ACT-1', organizationId: ctx.orgId, groupId: depot.id },
      })
    ).id;
    ctx.vanId = (
      await ctx.prisma.vehicle.create({
        data: { name: 'Van', plateNumber: 'ACT-2', organizationId: ctx.orgId },
      })
    ).id;

    ctx.depotId = (
      await ctx.prisma.geofence.create({
        data: {
          name: 'Depot',
          organizationId: ctx.orgId,
          type: 'CIRCLE',
          centerLat: 59.33,
          centerLon: 18.06,
          radius: 300,
        },
      })
    ).id;
  });

  afterAll(async () => {
    await ctx.prisma.activity.deleteMany({ where: { Vehicle: { organizationId: ctx.orgId } } });
    await ctx.prisma.geofence.deleteMany({ where: { organizationId: ctx.orgId } });
    await ctx.prisma.vehicle.deleteMany({ where: { organizationId: ctx.orgId } });
    await ctx.prisma.group.deleteMany({ where: { organizationId: ctx.orgId } });
    await ctx.prisma.organization.delete({ where: { id: ctx.orgId } });
    await ctx.app.close();
  });

  beforeEach(async () => {
    await ctx.prisma.activity.deleteMany({ where: { Vehicle: { organizationId: ctx.orgId } } });
    await ctx.prisma.activity.createMany({
      data: [
        {
          organizationId: ctx.orgId,
          vehicleId: ctx.truckId,
          type: 'trip',
          severity: 'LOW',
          begin: at('2026-08-26T08:00:00Z'),
          end: at('2026-08-26T09:00:00Z'),
          // 9 rather than 90: as a string "9" sorts above "50", so a filter
          // comparing text instead of numbers passes the >= 50 test with this
          // row and fails the < 50 one.
          metrics: { distance: 9, duration: 3600, maxSpeed: 92 },
        },
        {
          organizationId: ctx.orgId,
          vehicleId: ctx.truckId,
          type: 'speeding',
          severity: 'HIGH',
          begin: at('2026-08-26T08:30:00Z'),
          end: at('2026-08-26T08:35:00Z'),
          metrics: { distance: 120, duration: 300, maxSpeed: 104 },
        },
        {
          organizationId: ctx.orgId,
          vehicleId: ctx.truckId,
          type: 'geofence-visit',
          severity: 'LOW',
          begin: at('2026-08-26T09:00:00Z'),
          end: at('2026-08-26T10:00:00Z'),
          metrics: { geofenceId: ctx.depotId },
        },
        // Still running.
        {
          organizationId: ctx.orgId,
          vehicleId: ctx.vanId,
          type: 'trip',
          severity: 'LOW',
          begin: at('2026-08-26T11:00:00Z'),
        },
      ],
    });
  });

  return ctx;
}
