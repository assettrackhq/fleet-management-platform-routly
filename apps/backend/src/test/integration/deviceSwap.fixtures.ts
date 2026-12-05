/**
 * Shared setup for the device swap tests: a van whose tracker changes mid-range,
 * with telemetry on both trackers and a trip across the swap. The idents carry
 * a random run id, so every part file seeds rows of its own.
 */

import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { NormalizedMessage } from 'fleet-telematics-engine';
import { afterAll, beforeAll, expect } from 'vitest';
import { assignDevice } from '../../../scripts/lib/deviceAssignments.js';
import { tripRows } from '../tripRows.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
process.env.TELEMETRY_BACKEND = 'postgres';
process.env.CLICKHOUSE_MOCK = 'true';

const DAY = 86_400_000;
const today = Date.now() - (Date.now() % DAY);
export const at = (days: number, hour: number) => new Date(today + days * DAY + hour * 3_600_000);
export const run = randomUUID().slice(0, 8);
export const OLD = `swap-old-${run}`;
export const NEW = `swap-new-${run}`;
/** The swap: the old tracker feeds the van before it, the new one after. */
export const SWAP = at(-1, 12);
export const window = `from=${at(-2, 0).toISOString()}&to=${at(0, 0).toISOString()}`;

interface SwapState {
  app: FastifyInstance;
  organizationId: string;
  vehicleId: string;
  otherVehicleId: string;
  oldId: string;
  newId: string;
  tripId: string;
}

export const swap = {} as SwapState;

/** One position, told apart by latitude and speed. */
function point(
  ident: string,
  timestamp: Date,
  lat: number,
  speed: number,
  fuelLevel = 0
): NormalizedMessage {
  return {
    ident,
    timestamp,
    fuelLevel,
    mileage: 0,
    lat,
    lon: 21,
    altitude: null,
    speed,
    course: 90,
    satellites: 9,
    hdop: 1,
    positionValid: true,
    ignition: true,
    movement: true,
    gsmSignal: null,
    batteryVoltage: null,
    externalVoltage: null,
    rawData: {},
  };
}

const headers = () => ({
  'x-test-org-id': swap.organizationId,
  'x-test-user-id': 'device-swap',
  'x-test-role': 'ADMIN',
});

export async function get<T>(url: string): Promise<T> {
  const response = await swap.app.inject({ method: 'GET', url, headers: headers() });
  expect(response.statusCode, response.body).toBe(200);
  return response.json() as T;
}

export function deviceSwapFixture() {
  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
    const { buildApp } = await import('../../app.js');
    const app = await buildApp({ logger: false });
    swap.app = app;
    await app.ready();
    const { prisma } = app;

    const organizationId = (
      await prisma.organization.create({ data: { name: 'Swap', slug: `swap-${run}` } })
    ).id;
    swap.organizationId = organizationId;
    const vehicle = (name: string) =>
      prisma.vehicle.create({ data: { name, plateNumber: `${name}-${run}`, organizationId } });
    const vehicleId = (await vehicle('Van')).id;
    const otherVehicleId = (await vehicle('Other')).id;
    const device = (ident: string) =>
      prisma.device.create({ data: { ident, organizationId }, select: { id: true } });
    const oldId = (await device(OLD)).id;
    const newId = (await device(NEW)).id;

    // The old tracker was always there; the new one goes in at SWAP.
    await assignDevice(prisma, { organizationId, deviceId: oldId, vehicleId });
    await assignDevice(prisma, { organizationId, deviceId: newId, vehicleId, at: SWAP });

    await app.telemetry.insertBatch([
      point(OLD, at(-2, 8), 52, 40),
      point(OLD, at(-1, 9), 52.1, 41, 50),
      // The old box keeps reporting after it left the van, and the new one
      // reported before it went in: neither is this van's.
      point(OLD, at(-1, 15), 59, 99, 10),
      point(NEW, at(-1, 8), 11, 120, 10),
      point(NEW, at(-1, 14), 10, 80, 80),
      point(NEW, at(-1, 20), 10.1, 81, 70),
    ]);

    const tripId = (
      await tripRows(prisma).create({
        data: {
          organizationId,
          vehicleId,
          startTime: at(-1, 6),
          endTime: at(-1, 21),
          distance: 100,
          duration: 54_000,
          maxSpeed: 90,
          avgSpeed: 50,
        },
      })
    ).id;
    Object.assign(swap, { vehicleId, otherVehicleId, oldId, newId, tripId });
  });

  afterAll(async () => {
    const { app, organizationId } = swap;
    if (!app) return;
    const idents = [OLD, NEW];
    await app.prisma.telemetry.deleteMany({ where: { ident: { in: idents } } });
    await app.prisma.telemetryHourly.deleteMany({ where: { ident: { in: idents } } });
    if (organizationId) {
      await app.prisma.activity.deleteMany({ where: { organizationId } });
      await app.prisma.vehicle.deleteMany({ where: { organizationId } });
      await app.prisma.organization.delete({ where: { id: organizationId } });
    }
    await app.close();
  });
}
