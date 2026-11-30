/**
 * Fixtures for the fuel event ordering test: the vehicles, drivers and events
 * carry fixed ids (the expected orders are written against them), so the whole
 * suite stays in one test file and one organisation.
 */

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, expect } from 'vitest';
import type { FuelEventSort } from '../../services/fuel/eventSort.js';

const SLUG = 'test-fuel-event-sort';
const FROM = '2026-09-01T00:00:00.000Z';
const TO = '2026-09-10T00:00:00.000Z';
export const DIRS = ['asc', 'desc'] as const;
export type Dir = (typeof DIRS)[number];
const FILL = 'FUEL_FILL';
const DRAIN = 'FUEL_DRAIN';
export type Row = {
  id: string;
  type: string;
  timestamp: string;
  vehicleName: string;
  driverName: string | null;
  volume: number | null;
};
const VEHICLES = {
  '8b212470-e656-5196-b6b6-dd726809176f': {
    name: 'Alpha',
    driverId: 'e276e830-c0ac-5da8-86cf-db0a6cc696f3',
    driver: 'Zoe',
  },
  '41dffb2e-26e8-5303-9aec-7845c1d74ea7': {
    name: 'Bravo',
    driverId: '2da65593-4f07-5899-80d1-4047acbfddda',
    driver: 'Mia',
  },
  '666c1294-b736-5a60-84da-fca4c8f451db': { name: 'Charlie', driverId: null, driver: null },
} as const;
type VehicleId = keyof typeof VEHICLES;
/** vehicle, type, timestamp, data. */
export type Seed = [VehicleId, typeof FILL | typeof DRAIN, string, Record<string, number>];
const at = (day: number, hour: number) => `2026-09-0${day}T0${hour}:00:00.000Z`;
/** E1..E6: a fill and a drain on each vehicle, in time order. */
export const SEED: Seed[] = [
  ['8b212470-e656-5196-b6b6-dd726809176f', FILL, at(1, 8), { fillAmount: 50 }],
  ['41dffb2e-26e8-5303-9aec-7845c1d74ea7', DRAIN, at(1, 9), { drainAmount: 10 }],
  ['666c1294-b736-5a60-84da-fca4c8f451db', FILL, at(2, 8), { volume: 30 }],
  ['8b212470-e656-5196-b6b6-dd726809176f', DRAIN, at(2, 9), { volume: 20 }],
  ['41dffb2e-26e8-5303-9aec-7845c1d74ea7', FILL, at(3, 8), { fillAmount: 40 }],
  ['666c1294-b736-5a60-84da-fca4c8f451db', DRAIN, at(3, 9), { drainAmount: 5 }],
];

/** Indices into SEED. Inside an equal lead value the newest event reads first. */
export const EXPECTED: Record<FuelEventSort, { asc: number[]; desc: number[] }> = {
  timestamp: { asc: [0, 1, 2, 3, 4, 5], desc: [5, 4, 3, 2, 1, 0] },
  vehicle: { asc: [3, 0, 4, 1, 5, 2], desc: [5, 2, 4, 1, 3, 0] },
  driver: { asc: [4, 1, 3, 0, 5, 2], desc: [5, 2, 3, 0, 4, 1] },
  type: { asc: [5, 3, 1, 4, 2, 0], desc: [4, 2, 0, 5, 3, 1] },
  volume: { asc: [5, 1, 3, 2, 4, 0], desc: [0, 4, 2, 3, 1, 5] },
};
export const seedLead: Record<FuelEventSort, (seed: Seed) => unknown> = {
  timestamp: (seed) => seed[2],
  vehicle: (seed) => VEHICLES[seed[0]].name,
  driver: (seed) => VEHICLES[seed[0]].driver,
  type: (seed) => seed[1],
  volume: (seed) => seed[3].fillAmount ?? seed[3].drainAmount ?? seed[3].volume ?? 0,
};
export const rowLead: Record<FuelEventSort, (row: Row) => unknown> = {
  timestamp: (row) => row.timestamp,
  vehicle: (row) => row.vehicleName,
  driver: (row) => row.driverName,
  type: (row) => row.type,
  volume: (row) => row.volume,
};

const fuel = {} as { app: FastifyInstance; orgId: string };

const headers = () => ({
  'x-test-org-id': fuel.orgId,
  'x-test-user-id': 'fuel-sort',
  'x-test-role': 'ADMIN',
});
export const EVENTS = '/v1/fuel/events',
  RANGE = `from=${FROM}&to=${TO}`;

/** GET with the fuel test's organisation headers. */
export const get = (url: string) => fuel.app.inject({ method: 'GET', url, headers: headers() });

export async function events(sort: FuelEventSort, dir: Dir, limit = 100, page = 1): Promise<Row[]> {
  const url = `${EVENTS}?${RANGE}&sort=${sort}&dir=${dir}&limit=${limit}&page=${page}`;
  const response = await get(url);
  expect(response.statusCode).toBe(200);
  return (response.json() as { data: Row[] }).data;
}

export function fuelEventSortFixture() {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    const app = await buildApp({ logger: false });
    fuel.app = app;
    await app.ready();
    const { prisma } = app;

    const org = await prisma.organization.upsert({
      where: { slug: SLUG },
      update: {},
      create: { name: 'Fuel event sort', slug: SLUG },
    });
    const orgId = org.id;
    fuel.orgId = orgId;
    // An aborted earlier run must not leave extra rows in the order.
    await prisma.event.deleteMany({ where: { Vehicle: { organizationId: orgId } } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.driver.deleteMany({ where: { organizationId: orgId } });

    await prisma.driver.createMany({
      data: [
        { id: 'e276e830-c0ac-5da8-86cf-db0a6cc696f3', name: 'Zoe', organizationId: orgId },
        { id: '2da65593-4f07-5899-80d1-4047acbfddda', name: 'Mia', organizationId: orgId },
      ],
    });
    await prisma.vehicle.createMany({
      data: Object.entries(VEHICLES).map(([id, vehicle], index) => ({
        id,
        name: vehicle.name,
        plateNumber: `SORT-${index + 1}`,
        organizationId: orgId,
      })),
    });
    await prisma.driverAssignment.createMany({
      data: Object.entries(VEHICLES).flatMap(([vehicleId, vehicle]) =>
        vehicle.driverId
          ? [{ organizationId: orgId, vehicleId, driverId: vehicle.driverId, beganAt: new Date(0) }]
          : []
      ),
    });
    await prisma.event.createMany({
      data: SEED.map(([vehicleId, type, timestamp, data], index) => ({
        organizationId: orgId,
        id: `01900000-0000-7000-8000-${String(index).padStart(12, '0')}`,
        vehicleId,
        type,
        timestamp: new Date(timestamp),
        value: data.fillAmount ?? data.drainAmount ?? data.volume ?? null,
        data,
      })),
    });
  });

  afterAll(async () => {
    const { app, orgId } = fuel;
    if (app) {
      const { prisma } = app;
      await prisma.event.deleteMany({ where: { Vehicle: { organizationId: orgId } } });
      await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
      await prisma.driver.deleteMany({ where: { organizationId: orgId } });
      await prisma.organization.deleteMany({ where: { id: orgId } });
      await app.close();
    }
  });
}
