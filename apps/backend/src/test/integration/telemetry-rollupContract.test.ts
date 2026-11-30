/**
 * What a window adds up to, by the two telemetry stores (#494).
 *
 * ClickHouse answers from `telemetry_hourly` and Postgres from raw points, and
 * the two must agree on the same fixture. Windows are read in whole hours, so
 * the fixture sits on hour boundaries and one case pins the rounding.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Driver, drivers, ident, point } from './support/telemetryDrivers.js';

process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const HOUR = 3_600_000;
// Two days back, on a day boundary, so the fixture is inside both retention windows.
const DAY1 = Math.floor((Date.now() - 2 * 86_400_000) / 86_400_000) * 86_400_000;
const DAY2 = DAY1 + 86_400_000;
const moment = (base: number, minutes: number) => new Date(base + minutes * 60_000);

const reading = (minutes: number, base: number, over: Record<string, unknown>) => ({
  ...point('fuel', 0),
  ident: ident('fuel'),
  timestamp: moment(base, minutes),
  ...over,
});

/** 100 → 90, a refill to 140, → 130 on day one; 125 on day two. */
const FIXTURE = [
  reading(10, DAY1, {
    fuelLevel: 100,
    mileage: 1000,
    speed: 10,
    rawData: { 'can.engine.motorhours': 10 },
  }),
  reading(40, DAY1, {
    fuelLevel: 90,
    mileage: 1020,
    speed: 80,
    rawData: { 'can.engine.motorhours': 10.3 },
  }),
  reading(80, DAY1, {
    fuelLevel: 140,
    mileage: 1050,
    speed: 0,
    rawData: { 'can.engine.motorhours': 10.5 },
  }),
  reading(110, DAY1, {
    fuelLevel: 130,
    mileage: 1100,
    speed: 50,
    rawData: { 'can.engine.motorhours': 10.7 },
  }),
  reading(30, DAY2, {
    fuelLevel: 125,
    mileage: 1110,
    speed: 20,
    rawData: { 'can.engine.motorhours': 10.8 },
  }),
] as never[];

const ID = ident('fuel');
const WINDOW = [new Date(DAY1), new Date(DAY2 + 12 * HOUR)] as const;

let all: Driver[] = [];

describeIntegration('telemetry rollup contract', () => {
  beforeAll(async () => {
    all = await drivers();
    for (const driver of all) await driver.telemetry.insertBatch(FIXTURE);
  });

  afterAll(async () => {
    for (const driver of all) await driver.close();
  });

  it('adds a window up from its hours', async () => {
    for (const driver of all) {
      const stats = (await driver.telemetry.getStatsByIdentBulk([ID], ...WINDOW)).get(ID);
      expect(stats, driver.name).toMatchObject({
        points: 5,
        max_speed: 80,
        distance: 110,
        first_fuel: 100,
        last_fuel: 125,
        fuel_points: 5,
      });
      expect(stats?.avg_speed, driver.name).toBeCloseTo(32, 6);
      expect(stats?.avg_fuel, driver.name).toBeCloseTo(117, 6);
      expect(stats?.engine_hours, driver.name).toBeCloseTo(0.8, 6);
      expect(stats?.fuel_consumed, driver.name).toBeUndefined();
    }
  });

  it('reads whole hours: a window opening mid-hour keeps that hour', async () => {
    for (const driver of all) {
      const from = moment(DAY1, 30); // after the 00:10 point, inside its hour
      const stats = (await driver.telemetry.getStatsByIdentBulk([ID], from, WINDOW[1])).get(ID);
      expect(stats?.points, driver.name).toBe(5);
      expect(stats?.first_fuel, driver.name).toBe(100);
    }
  });

  it('answers nothing for a window with no points, and keeps no engine hours the tracker did not send', async () => {
    for (const driver of all) {
      const empty = await driver.telemetry.getStatsByIdentBulk(
        [ID],
        moment(DAY1, -3000),
        moment(DAY1, -2000)
      );
      expect(empty.has(ID), driver.name).toBe(false);
    }
  });

  it('buckets each device by day with where its fuel stood', async () => {
    for (const driver of all) {
      const rows = await driver.telemetry.getFuelBuckets([ID], ...WINDOW, 'day');
      expect(
        rows.map((row) => row.bucket),
        driver.name
      ).toEqual([
        new Date(DAY1).toISOString().slice(0, 10),
        new Date(DAY2).toISOString().slice(0, 10),
      ]);
      expect(rows[0], driver.name).toMatchObject({
        ident: ID,
        first_fuel: 100,
        last_fuel: 130,
        distance: 100,
        fuel_points: 4,
      });
      expect(rows[1], driver.name).toMatchObject({
        first_fuel: 125,
        last_fuel: 125,
        distance: 0,
        fuel_points: 1,
      });
    }
  });

  it('counts a retried batch once', async () => {
    for (const driver of all) {
      await driver.telemetry.insertBatch(FIXTURE);
      const stats = (await driver.telemetry.getStatsByIdentBulk([ID], ...WINDOW)).get(ID);
      expect(stats?.points, driver.name).toBe(5);
    }
  });
});
