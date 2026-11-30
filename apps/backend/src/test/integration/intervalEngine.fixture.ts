/**
 * The interval engine against real Redis and a real database.
 *
 * One thing only unit tests could not catch: `getStatesBatch` keys its result
 * by device and then by calculator, and reading it the other way round finds
 * nothing silently. Every batch then starts from a clean state, and an interval
 * spanning two batches — which on a real fleet is most of them — is lost.
 */

import type { PrismaClient } from '@prisma/client';

import type { FastifyInstance } from 'fastify';

import { afterAll, beforeAll, beforeEach, describe } from 'vitest';
import { installed } from '../deviceRows.js';

process.env.SKIP_AUTH = 'true';

process.env.NODE_ENV = 'test';

process.env.CLICKHOUSE_MOCK = 'false';

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

export let app: FastifyInstance;

export let prisma: PrismaClient;

export let orgId: string;

export let vehicleId: string;

export const BASE = new Date('2026-08-26T08:00:00Z').getTime();

export function message(minute: number, speed: number) {
  return {
    ident: 'engine-1',
    timestamp: new Date(BASE + minute * 60_000),
    lat: 59.33 + minute * 0.001,
    lon: 18.06,
    altitude: 0,
    speed,
    course: 0,
    satellites: 8,
    hdop: 1,
    positionValid: true,
    ignition: true,
    movement: null,
    gsmSignal: 20,
    batteryVoltage: 4,
    externalVoltage: 13,
    fuelLevel: 60,
    mileage: 1000 + minute,
    rawData: {},
  };
}

export function registerFixtures() {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-interval-engine' },
      update: {},
      create: { name: 'Interval engine', slug: 'test-interval-engine' },
    });
    orgId = org.id;

    vehicleId = (
      await prisma.vehicle.create({
        data: {
          ...installed(orgId, { ident: 'engine-1' }),
          name: 'Truck',
          plateNumber: 'ENG-1',
          organizationId: orgId,
        },
      })
    ).id;
  });

  afterAll(async () => {
    await prisma.activity.deleteMany({ where: { vehicleId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.delete({ where: { id: orgId } });
    await app.close();
  });

  beforeEach(async () => {
    await prisma.activity.deleteMany({ where: { vehicleId } });
    for (const slug of ['idle', 'speeding', 'connectivity', 'stop', 'parking', 'geofence-visit']) {
      await app.stateManager.deleteState(`interval:${slug}`, vehicleId);
    }
  });
}
