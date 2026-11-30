/**
 * Fuel module integration tests (#114)
 *
 * The unit's fuel settings resolved over a real database, with a trailer that
 * never calculates fuel, and the recalculation route: its period bounds, its
 * tenant check, and a job that runs in the background and reports back.
 */

import type { PrismaClient } from '@prisma/client';

import type { FastifyInstance } from 'fastify';

import { afterAll, beforeAll, describe, expect } from 'vitest';
import { installed } from '../deviceRows.js';

process.env.SKIP_AUTH = 'true';

process.env.NODE_ENV = 'test';

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

export let app: FastifyInstance;

let prisma: PrismaClient;

let testOrgId: string;

let testUserId: string;

export let truckId: string;

export let trailerId: string;

export let undeviceId: string;

export const HOUR = 3_600_000;

export function authHeaders() {
  return {
    'x-test-org-id': testOrgId,
    'x-test-user-id': testUserId,
    'x-test-role': 'ADMIN',
  };
}

export async function resolvedFuel(vehicleId: string) {
  const res = await app.inject({
    method: 'GET' as const,
    url: `/v1/analysis-profiles/resolved/${vehicleId}?kind=fuel`,
    headers: authHeaders(),
  });
  expect(res.statusCode).toBe(200);
  return res.json();
}

export function recalculate(payload: Record<string, unknown>) {
  return app.inject({
    method: 'POST' as const,
    url: '/v1/fuel/recalculations',
    headers: authHeaders(),
    payload,
  });
}

export function registerFixtures() {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-fuel-module-integration' },
      update: {},
      create: { name: 'Test Fuel Module Org', slug: 'test-fuel-module-integration' },
    });
    testOrgId = org.id;
    const user = await prisma.user.upsert({
      where: { email: 'test-fuel-module@integration.com' },
      update: { organizationId: testOrgId },
      create: {
        email: 'test-fuel-module@integration.com',
        name: 'Test Fuel Module User',
        role: 'ADMIN',
        organizationId: testOrgId,
      },
    });
    testUserId = user.id;

    const truck = await prisma.vehicle.create({
      data: {
        ...installed(testOrgId, { ident: `fuel-itest-${Date.now()}` }),
        name: 'Truck',
        plateNumber: 'FUEL-001',
        organizationId: testOrgId,
      },
    });
    truckId = truck.id;
    const trailer = await prisma.vehicle.create({
      data: {
        ...installed(testOrgId, { ident: `fuel-itest-trailer-${Date.now()}` }),
        name: 'Trailer',
        plateNumber: 'FUEL-002',
        organizationId: testOrgId,
        assetClass: 'UNPOWERED',
        // A tracked trailer: the device is there, so only its class refuses it.
      },
    });
    trailerId = trailer.id;
    const undevice = await prisma.vehicle.create({
      data: { name: 'Van', plateNumber: 'FUEL-003', organizationId: testOrgId },
    });
    undeviceId = undevice.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.analysisProfile.deleteMany({
      where: {
        OR: [{ organizationId: testOrgId }, { vehicle: { organizationId: testOrgId } }],
      },
    });
    await prisma.event.deleteMany({
      where: { vehicleId: { in: [truckId, trailerId, undeviceId] } },
    });
    await prisma.vehicle.deleteMany({ where: { organizationId: testOrgId } });
    await prisma.user.deleteMany({ where: { organizationId: testOrgId } });
    await prisma.organization.deleteMany({ where: { id: testOrgId } });
    if (app) await app.close();
  });
}
