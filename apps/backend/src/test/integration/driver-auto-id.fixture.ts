/**
 * Driver Auto-Identification Integration Tests
 *
 * Drives the real telemetry processing pipeline (DriverIdentificationService,
 * DriverCalculator, TripCalculator, Redis active-driver state, Postgres event &
 * trip persistence) against a live database. Telemetry is fed directly through
 * processEvents/saveEvents to exercise the same code path the webhook route uses
 * without requiring ClickHouse.
 *
 * Asserts:
 * - a driver key carried by telemetry resolves to the matching Driver,
 * - a DRIVER_CHANGED event is emitted,
 * - a subsequent trip is attributed to the auto-identified driver (overriding
 *   the vehicle's open assignment).
 */

import type { PrismaClient } from '@prisma/client';

import type { FastifyInstance } from 'fastify';

import { afterAll, beforeAll, beforeEach, describe } from 'vitest';

process.env.SKIP_AUTH = 'true';

process.env.NODE_ENV = 'test';

const shouldRunIntegrationTests = process.env.RUN_INTEGRATION_TESTS === 'true';

export const describeIntegration = shouldRunIntegrationTests ? describe : describe.skip;

export let app: FastifyInstance;

export let prisma: PrismaClient;

export let testOrgId: string;

export const DRIVER_KEY = 'IBUTTON-AUTOID-TEST';

export function registerFixtures() {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-driver-autoid-integration' },
      update: {},
      create: { name: 'Test Driver AutoId Org', slug: 'test-driver-autoid-integration' },
    });
    testOrgId = org.id;
  });

  afterAll(async () => {
    if (!prisma) return;
    // Deleting vehicles cascades their events and trip metadata.
    await prisma.vehicle.deleteMany({ where: { organizationId: testOrgId } });
    await prisma.driver.deleteMany({ where: { organizationId: testOrgId } });
    await prisma.organization.deleteMany({ where: { id: testOrgId } });
    if (app) await app.close();
  });

  beforeEach(async () => {
    if (!prisma) return;
    const { resetDriverIdentificationService } = await import(
      '../../services/drivers/DriverIdentificationService.js'
    );
    resetDriverIdentificationService();

    // Cascade-delete events/trips via vehicles, then drivers.
    await prisma.vehicle.deleteMany({ where: { organizationId: testOrgId } });
    await prisma.driver.deleteMany({ where: { organizationId: testOrgId } });
  });
}
