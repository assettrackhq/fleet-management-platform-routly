import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect } from 'vitest';
import { tripRows } from '../tripRows.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

export const T = (iso: string) => new Date(iso);
export const WINDOW = 'from=2026-10-01T00:00:00Z&to=2026-10-08T00:00:00Z';

export interface TripsTableContext {
  app: FastifyInstance;
  prisma: PrismaClient;
  orgId: string;
  northId: string;
  depotId: string;
  annaId: string;
  truckAId: string;
  truckBId: string;
  vanId: string;
  scopedUserId: string;
  otherOrgId: string;
  /** Trip id by vehicle, for the cases that name rows rather than filters. */
  tripOf: Map<string, string>;
  headers: () => Record<string, string>;
  /** A caller whose only grant is Truck B, which sits directly under North. */
  scopedHeaders: () => Record<string, string>;
  get: (
    path: string,
    as?: Record<string, string>
  ) => Promise<{ data: Array<Record<string, unknown>>; nextCursor: string | null }>;
}

/** Registers the shared setup for one trips-table part file; `key` keeps parts apart in the database. */
export function useTripsTableFixture(key: string): TripsTableContext {
  const ctx = {} as TripsTableContext;
  ctx.headers = () => ({ 'x-test-org-id': ctx.orgId, 'x-test-role': 'ADMIN' });
  ctx.scopedHeaders = () => ({
    'x-test-org-id': ctx.orgId,
    'x-test-user-id': ctx.scopedUserId,
    'x-test-role': 'USER',
  });
  ctx.get = async (path, as = ctx.headers()) => {
    const response = await ctx.app.inject({ method: 'GET', url: path, headers: as });
    expect(response.statusCode).toBe(200);
    return response.json();
  };

  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    ctx.app = await buildApp({ logger: false });
    await ctx.app.ready();
    ctx.prisma = ctx.app.prisma;

    const org = await ctx.prisma.organization.upsert({
      where: { slug: `test-trips-table-${key}` },
      update: {},
      create: { name: 'Trips Table', slug: `test-trips-table-${key}` },
    });
    ctx.orgId = org.id;

    // Region → depot: picking the region must bring the depot's trucks.
    const north = await ctx.prisma.group.create({
      data: { name: 'North', organizationId: ctx.orgId },
    });
    ctx.northId = north.id;
    const depot = await ctx.prisma.group.create({
      data: { name: 'Depot', organizationId: ctx.orgId, parentId: ctx.northId },
    });
    ctx.depotId = depot.id;

    const anna = await ctx.prisma.driver.create({
      data: { name: 'Anna', organizationId: ctx.orgId },
    });
    ctx.annaId = anna.id;

    const truckA = await ctx.prisma.vehicle.create({
      data: {
        name: 'Truck A',
        plateNumber: 'TT-1',
        organizationId: ctx.orgId,
        groupId: ctx.depotId,
      },
    });
    ctx.truckAId = truckA.id;
    const truckB = await ctx.prisma.vehicle.create({
      data: {
        name: 'Truck B',
        plateNumber: 'TT-2',
        organizationId: ctx.orgId,
        groupId: ctx.northId,
      },
    });
    ctx.truckBId = truckB.id;
    const van = await ctx.prisma.vehicle.create({
      data: { name: 'Van', plateNumber: 'TT-3', organizationId: ctx.orgId },
    });
    ctx.vanId = van.id;

    await tripRows(ctx.prisma).createMany({
      data: [
        {
          organizationId: ctx.orgId,
          vehicleId: ctx.truckAId,
          driverId: ctx.annaId,
          startTime: T('2026-10-05T06:00:00Z'),
          endTime: T('2026-10-05T08:00:00Z'),
          distance: 120,
          duration: 7200,
          maxSpeed: 95,
          avgSpeed: 60,
          tripType: 'BUSINESS',
        },
        {
          organizationId: ctx.orgId,
          vehicleId: ctx.truckBId,
          startTime: T('2026-10-06T06:00:00Z'),
          endTime: T('2026-10-06T07:00:00Z'),
          distance: 30,
          duration: 3600,
          maxSpeed: 80,
          avgSpeed: 40,
          tripType: 'PERSONAL',
        },
        {
          organizationId: ctx.orgId,
          vehicleId: ctx.vanId,
          startTime: T('2026-10-07T06:00:00Z'),
          endTime: T('2026-10-07T06:30:00Z'),
          distance: 5,
          duration: 1800,
          maxSpeed: 60,
          avgSpeed: 30,
          tripType: 'COMMUTE',
        },
      ],
    });

    const rows = await tripRows(ctx.prisma).findMany({
      where: { vehicleId: { in: [ctx.truckAId, ctx.truckBId, ctx.vanId] } },
      select: { id: true, vehicleId: true },
    });
    ctx.tripOf = new Map(rows.map((row) => [row.vehicleId, row.id]));

    const scoped = await ctx.prisma.user.create({
      data: {
        email: `scoped@trips-table-${key}.test`,
        name: 'Scoped',
        organizationId: ctx.orgId,
        role: 'USER',
      },
    });
    ctx.scopedUserId = scoped.id;
    await ctx.prisma.userVehicleGrant.create({
      data: { userId: ctx.scopedUserId, vehicleId: ctx.truckBId, organizationId: ctx.orgId },
    });

    const other = await ctx.prisma.organization.upsert({
      where: { slug: `test-trips-table-${key}-other` },
      update: {},
      create: { name: 'Trips Table Other', slug: `test-trips-table-${key}-other` },
    });
    ctx.otherOrgId = other.id;
  });

  afterAll(async () => {
    if (!ctx.prisma) return;
    await tripRows(ctx.prisma).deleteMany({
      where: { vehicleId: { in: [ctx.truckAId, ctx.truckBId, ctx.vanId] } },
    });
    await ctx.prisma.userVehicleGrant.deleteMany({ where: { organizationId: ctx.orgId } });
    await ctx.prisma.vehicle.deleteMany({
      where: { id: { in: [ctx.truckAId, ctx.truckBId, ctx.vanId] } },
    });
    await ctx.prisma.user.deleteMany({ where: { id: ctx.scopedUserId } });
    await ctx.prisma.group.deleteMany({ where: { id: { in: [ctx.northId, ctx.depotId] } } });
    await ctx.prisma.driver.deleteMany({ where: { id: ctx.annaId } });
    await ctx.prisma.organization.delete({ where: { id: ctx.orgId } });
    if (ctx.otherOrgId) await ctx.prisma.organization.delete({ where: { id: ctx.otherOrgId } });
    if (ctx.app) await ctx.app.close();
  });

  return ctx;
}
