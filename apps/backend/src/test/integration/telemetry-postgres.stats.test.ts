/**
 * Postgres telemetry backend integration tests: stats aggregation.
 *
 * Gated on RUN_INTEGRATION_TESTS, like the other suites in this directory.
 */

import { fuelConsumed } from 'fleet-telematics-analytics';
import { beforeEach, describe, expect, it } from 'vitest';
import { at, point, postgresTelemetryFixture } from './telemetry-postgres.fixtures.js';

process.env.NODE_ENV = 'test';

const shouldRun = process.env.RUN_INTEGRATION_TESTS === 'true';
const describeIntegration = shouldRun ? describe : describe.skip;

const IDENT_A = 'pg-telemetry-stats-a';
const IDENT_B = 'pg-telemetry-stats-b';

describeIntegration('Postgres telemetry backend', () => {
  const ctx = postgresTelemetryFixture([IDENT_A, IDENT_B]);

  describe('stats', () => {
    beforeEach(async () => {
      // Fuel: 100 → 90 → 80 (consumed 20), then a refill to 140 (must NOT count
      // as consumption), then 130 (a further 10). Total consumed = 30.
      await ctx.telemetry.insertBatch([
        point(IDENT_A, 0, { fuelLevel: 100, mileage: 1000, speed: 10 }),
        point(IDENT_A, 10, { fuelLevel: 90, mileage: 1020, speed: 80 }),
        point(IDENT_A, 20, { fuelLevel: 80, mileage: 1040, speed: 60 }),
        point(IDENT_A, 30, { fuelLevel: 140, mileage: 1050, speed: 0, ignition: false }),
        point(IDENT_A, 40, { fuelLevel: 130, mileage: 1100, speed: 50 }),
      ]);
    });

    it('aggregates points, speed and distance', async () => {
      const stats = await ctx.telemetry.getStatsByIdent(IDENT_A, at(-1), at(100));
      expect(stats).not.toBeNull();
      expect(Number(stats!.points)).toBe(5);
      expect(stats!.max_speed).toBe(80);
      expect(stats!.distance).toBe(100); // 1100 - 1000
      expect(stats!.engine_hours).toBeNull();
    });

    it('leaves litres burnt to the caller, who has the refuel events', async () => {
      const stats = await ctx.telemetry.getStatsByIdent(IDENT_A, at(-1), at(100));
      expect(stats!.fuel_consumed).toBeUndefined();
      // 100 at the start, 130 at the end, and 60 L poured in between.
      expect(
        fuelConsumed({ opening: stats!.first_fuel, closing: stats!.last_fuel, refilled: 60 })
      ).toBeCloseTo(30, 6);
    });

    it('reports first and last fuel by time, not by value', async () => {
      const stats = await ctx.telemetry.getStatsByIdent(IDENT_A, at(-1), at(100));
      expect(stats!.first_fuel).toBe(100);
      expect(stats!.last_fuel).toBe(130);
    });

    it('returns null for a range with no points', async () => {
      expect(await ctx.telemetry.getStatsByIdent(IDENT_A, at(500), at(600))).toBeNull();
    });

    it('produces the same numbers per device in bulk', async () => {
      await ctx.telemetry.insertBatch([
        point(IDENT_B, 0, { fuelLevel: 50, mileage: 10 }),
        point(IDENT_B, 10, { fuelLevel: 45, mileage: 30 }),
      ]);

      const map = await ctx.telemetry.getStatsByIdentBulk([IDENT_A, IDENT_B], at(-1), at(100));
      expect(map.size).toBe(2);
      expect(map.get(IDENT_A)!.first_fuel).toBe(100);
      expect(map.get(IDENT_B)!.first_fuel).toBe(50);
      expect(map.get(IDENT_B)!.last_fuel).toBe(45);
      expect(map.get(IDENT_B)!.distance).toBe(20);
    });

    it("does not leak one device's fuel deltas into another", async () => {
      await ctx.telemetry.insertBatch([point(IDENT_B, 5, { fuelLevel: 999, mileage: 0 })]);
      const map = await ctx.telemetry.getStatsByIdentBulk([IDENT_A, IDENT_B], at(-1), at(100));
      expect(map.get(IDENT_B)!.last_fuel).toBe(999);
      expect(map.get(IDENT_A)!.last_fuel).toBe(130);
    });
  });
});
