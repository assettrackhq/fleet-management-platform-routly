import type { PrismaClient } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import {
  type EcoRollupFilter,
  rollupDrivers,
  rollupFleet,
  rollupVehicles,
} from '../EcoRollupService.js';

const ORG = 'org-1';

// --- Fixtures -------------------------------------------------------------
// A single scored trip for vehicle V1. The vehicle is STATICALLY assigned to
// driver A, but the trip was auto-identified to driver B and that is what the
// trip activity's driverId records. Eco attribution must follow the trip driver
// (B), not the static assignment (A).

const END_TIME = new Date('2026-01-10T10:00:00.000Z');

const breakdown = {
  fuel: { score: 80 },
  idling: { score: 90 },
  harsh: { score: 70 },
  speeding: { score: 60 },
  metrics: { distanceKm: 10, durationSec: 600, idleSec: 30 },
};

interface FakeTrip {
  id: string;
  vehicleId: string;
  end: Date;
  driverId: string | null;
  metrics: unknown;
  Vehicle: { name: string; plateNumber: string };
  Driver: { name: string } | null;
}

const trips: FakeTrip[] = [
  {
    id: 'trip-1',
    vehicleId: 'V1',
    end: END_TIME,
    driverId: 'driverB',
    metrics: { ecoScore: 75, ecoBreakdown: breakdown },
    Vehicle: { name: 'Truck 1', plateNumber: 'ABC-1' },
    Driver: { name: 'Driver B' },
  },
];

/** Minimal fake PrismaClient honoring the driver filter on `activity.findMany`. */
function makeFakePrisma(onScan?: () => void): PrismaClient {
  return {
    activity: {
      findMany: async ({ where }: { where: { driverId?: { in: string[] } } }) => {
        onScan?.();
        const drivers = where.driverId?.in;
        return trips.filter((t) => !drivers || (t.driverId && drivers.includes(t.driverId)));
      },
    },
  } as unknown as PrismaClient;
}

const baseFilter: EcoRollupFilter = {
  organizationId: ORG,
  from: new Date('2026-01-01T00:00:00.000Z'),
  to: new Date('2026-01-31T00:00:00.000Z'),
  vehicleIds: null,
};

describe('EcoRollupService driver attribution', () => {
  it('attributes the eco score to the trip driver (activity.driverId), not the static assignment', async () => {
    const prisma = makeFakePrisma();
    const drivers = await rollupDrivers(prisma, baseFilter);

    expect(drivers).toHaveLength(1);
    expect(drivers[0].driverId).toBe('driverB');
    expect(drivers[0].driverName).toBe('Driver B');
    expect(drivers[0].tripCount).toBe(1);
    expect(drivers[0].avgEcoScore).toBe(75);
  });

  it('driverIds filter matches the trip driver (B) and excludes the static driver (A)', async () => {
    const prisma = makeFakePrisma();

    const matchB = await rollupVehicles(prisma, { ...baseFilter, driverIds: ['driverB'] });
    expect(matchB).toHaveLength(1);
    expect(matchB[0].vehicleId).toBe('V1');

    const matchA = await rollupVehicles(prisma, { ...baseFilter, driverIds: ['driverA'] });
    expect(matchA).toHaveLength(0);
  });

  it('rollupFleet derives vehicle + fleet aggregates from a single scored-trip scan', async () => {
    let eventScans = 0;
    const prisma = makeFakePrisma(() => {
      eventScans += 1;
    });

    const fleet = await rollupFleet(prisma, baseFilter);
    expect(eventScans).toBe(1); // single DB scan, not two
    expect(fleet.tripCount).toBe(1);
    expect(fleet.avgEcoScore).toBe(75);
    expect(fleet.bestVehicleId).toBe('V1');
    expect(fleet.worstVehicleId).toBe('V1');
  });
});
