import type { PrismaClient } from '@prisma/client';
import type { FuelIdentBucket, TelemetryStats } from 'fleet-telematics-engine';
import { describe, expect, it, vi } from 'vitest';
import { fuelBucketRows, withFuelConsumed } from '../consumption.js';

const prismaWith = (rows: unknown[]) =>
  ({ $queryRaw: vi.fn().mockResolvedValue(rows) }) as unknown as PrismaClient;

const FROM = new Date('2026-03-01T00:00:00Z');
const TO = new Date('2026-03-03T00:00:00Z');

const stats = (first: number, last: number, fuelPoints = 4): TelemetryStats => ({
  points: 10,
  max_speed: 0,
  avg_speed: 0,
  distance: 0,
  engine_hours: null,
  first_timestamp: '',
  last_timestamp: '',
  first_fuel: first,
  last_fuel: last,
  fuel_points: fuelPoints,
});

describe('withFuelConsumed', () => {
  it('adds the refuel volume to the level lost', async () => {
    const prisma = prismaWith([{ vehicleId: 'v1', day: '', litres: 60 }]);
    const result = await withFuelConsumed(prisma, new Map([['v1', stats(100, 130)]]), FROM, TO);
    expect(result.get('v1')?.fuel_consumed).toBe(30);
  });

  it('reports nothing burnt for a device with no fuel readings, whatever was refuelled', async () => {
    const prisma = prismaWith([{ vehicleId: 'v1', day: '', litres: 60 }]);
    const result = await withFuelConsumed(prisma, new Map([['v1', stats(0, 0, 0)]]), FROM, TO);
    expect(result.get('v1')?.fuel_consumed).toBe(0);
  });

  it('asks for no events when no stats came back', async () => {
    const prisma = prismaWith([]);
    await withFuelConsumed(prisma, new Map(), FROM, TO);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});

describe('fuelBucketRows', () => {
  const row = (ident: string, bucket: string, first: number, last: number): FuelIdentBucket => ({
    ident,
    bucket,
    first_fuel: first,
    last_fuel: last,
    distance: 10,
    avg_fuel: 50,
    fuel_points: 3,
  });

  it('opens each day where the one before closed, then sums the devices', async () => {
    const prisma = prismaWith([{ vehicleId: 'v1', day: '2026-03-01', litres: 40 }]);
    const result = await fuelBucketRows(
      prisma,
      [
        { id: 'v1', ident: 'a' },
        { id: 'v2', ident: 'b' },
      ],
      [
        row('a', '2026-03-01', 100, 90),
        row('a', '2026-03-02', 85, 60),
        row('b', '2026-03-01', 50, 45),
      ],
      FROM,
      TO,
      (day) => day
    );
    // a: day one 100-90+40 = 50, day two opens at 90: 90-60 = 30. b: 5.
    expect(result.map((r) => [r.bucket, r.fuel_consumed])).toEqual([
      ['2026-03-01', 55],
      ['2026-03-02', 30],
    ]);
    expect(result[0]).toMatchObject({ distance: 20, fuel_points: 6, avg_fuel: 50 });
  });

  it('floors a day whose refills outweigh its burn at zero', async () => {
    const prisma = prismaWith([{ vehicleId: 'v1', day: '2026-03-01', litres: 40 }]);
    const result = await fuelBucketRows(
      prisma,
      [{ id: 'v1', ident: 'a' }],
      [row('a', '2026-03-01', 20, 90)],
      FROM,
      TO,
      (day) => day
    );
    expect(result[0].fuel_consumed).toBe(0);
  });
});
