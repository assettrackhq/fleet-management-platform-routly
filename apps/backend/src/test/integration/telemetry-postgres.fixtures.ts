/**
 * Shared setup for the Postgres telemetry backend tests: the point builder, a
 * real Prisma client and store, and a reset of the given idents around each
 * test. Every part file passes its own idents so parallel workers never share
 * rows.
 */

import type { PrismaClient } from '@prisma/client';
import type { TelemetryStore } from 'fleet-telematics-engine';
import { createPostgresTelemetryStore } from 'fleet-telematics-engine/postgres';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { createPrismaClient } from '../../lib/prismaClient.js';
import { prismaSqlClient } from '../../plugins/telemetry/prismaSqlClient.js';
import type { NormalizedMessage } from '../../types/index.js';

const BASE = new Date('2026-03-01T00:00:00.000Z');

/** Minutes after BASE, as a Date. */
export function at(minutes: number): Date {
  return new Date(BASE.getTime() + minutes * 60_000);
}

export function point(ident: string, minutes: number, over: Partial<NormalizedMessage> = {}) {
  return {
    ident,
    timestamp: at(minutes),
    lat: 59.3 + minutes / 10_000,
    lon: 18.0 + minutes / 10_000,
    speed: 40,
    course: 90,
    ignition: true,
    fuelLevel: 0,
    mileage: 0,
    altitude: 0,
    satellites: 9,
    hdop: 1,
    gsmSignal: 20,
    batteryVoltage: 12.5,
    externalVoltage: 13.8,
    ...over,
  } as unknown as NormalizedMessage;
}

interface PostgresTelemetry {
  prisma: PrismaClient;
  telemetry: TelemetryStore;
}

export function postgresTelemetryFixture(idents: string[]) {
  const ctx = {} as PostgresTelemetry;
  const reset = async () => {
    await ctx.prisma.telemetry.deleteMany({ where: { ident: { in: idents } } });
    await ctx.prisma.telemetryHourly.deleteMany({ where: { ident: { in: idents } } });
  };

  beforeAll(async () => {
    // Prisma 7 drops `datasources`; the adapter reads DATABASE_URL.
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
    ctx.prisma = createPrismaClient();
    await ctx.prisma.$connect();
    ctx.telemetry = createPostgresTelemetryStore({
      sql: prismaSqlClient(ctx.prisma),
      logger: console,
    });
  });

  afterAll(async () => {
    await reset();
    await ctx.prisma.$disconnect();
  });

  beforeEach(reset);

  return ctx;
}
