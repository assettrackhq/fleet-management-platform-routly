/**
 * Trip detection integration tests (#115)
 *
 * A group's and a unit's trip layers over a real database, the inheritance
 * endpoint naming the rung behind every value, a trailer that never detects
 * by ignition, and the trip recalculation route on the shared job runner.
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

export let groupId: string;

export let truckId: string;

export let trailerId: string;

export const HOUR = 3_600_000;

export function authHeaders() {
  return {
    'x-test-org-id': testOrgId,
    'x-test-user-id': testUserId,
    'x-test-role': 'ADMIN',
  };
}

export function put(payload: Record<string, unknown>) {
  return app.inject({
    method: 'PUT' as const,
    url: '/v1/analysis-profiles',
    headers: authHeaders(),
    payload: { kind: 'trip', ...payload },
  });
}

export async function inheritance(query: string) {
  const res = await app.inject({
    method: 'GET' as const,
    url: `/v1/analysis-profiles/inheritance?kind=trip${query}`,
    headers: authHeaders(),
  });
  expect(res.statusCode).toBe(200);
  return res.json();
}

export function recalculate(payload: Record<string, unknown>) {
  return app.inject({
    method: 'POST' as const,
    url: '/v1/trips/recalculations',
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
      where: { slug: 'test-trip-detection-integration' },
      update: {},
      create: { name: 'Test Trip Detection Org', slug: 'test-trip-detection-integration' },
    });
    testOrgId = org.id;
    const user = await prisma.user.upsert({
      where: { email: 'test-trip-detection@integration.com' },
      update: { organizationId: testOrgId },
      create: {
        email: 'test-trip-detection@integration.com',
        name: 'Test Trip Detection User',
        role: 'ADMIN',
        organizationId: testOrgId,
      },
    });
    testUserId = user.id;

    const group = await prisma.group.create({ data: { name: 'North', organizationId: testOrgId } });
    groupId = group.id;
    const truck = await prisma.vehicle.create({
      data: {
        ...installed(testOrgId, { ident: `trip-itest-${Date.now()}` }),
        name: 'Truck',
        plateNumber: 'TRIP-001',
        organizationId: testOrgId,
        groupId,
      },
    });
    truckId = truck.id;
    const trailer = await prisma.vehicle.create({
      data: {
        name: 'Trailer',
        plateNumber: 'TRIP-002',
        organizationId: testOrgId,
        groupId,
        assetClass: 'UNPOWERED',
      },
    });
    trailerId = trailer.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.analysisProfile.deleteMany({
      where: {
        OR: [
          { organizationId: testOrgId },
          { vehicle: { organizationId: testOrgId } },
          { groupId },
        ],
      },
    });
    await prisma.event.deleteMany({ where: { vehicleId: { in: [truckId, trailerId] } } });
    await prisma.vehicle.deleteMany({ where: { organizationId: testOrgId } });
    await prisma.group.deleteMany({ where: { organizationId: testOrgId } });
    await prisma.user.deleteMany({ where: { organizationId: testOrgId } });
    await prisma.organization.deleteMany({ where: { id: testOrgId } });
    if (app) await app.close();
  });
}
