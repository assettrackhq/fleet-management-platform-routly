/**
 * Sensor statistics over intervals (#265): single points and sensor readings.
 *
 * Runs on the Postgres telemetry driver; see telemetry-intervalStats.fixtures.ts
 * for the ClickHouse option.
 */

import { describe, expect, it } from 'vitest';
import { digital, intervalStatsFixture, open, win } from './telemetry-intervalStats.fixtures.js';

process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Sensor statistics over intervals', () => {
  const each = intervalStatsFixture();

  it('answers a single point with that reading and no step, an empty window with nothing', async () => {
    for (const { stats } of await each([
      win('one', 1, 1, open(['fc'])),
      win('none', 100, 200, open(['fc'])),
    ])) {
      expect(stats.get('one')).toEqual({
        count: 1,
        initial: 110,
        final: 110,
        min: 110,
        max: 110,
        avg: 110,
        delta: 0,
        onSeconds: 0,
      });
      expect(stats.has('none')).toBe(false);
    }
  });

  it('reads a sensor as the resolver does: fallbacks, scale, table, bounds, bit, validator', async () => {
    const table = open(['t'], {
      scale: 2,
      offset: 1,
      calibration: [
        { raw: 20, value: 100 },
        { raw: 0, value: 0 },
      ],
    });
    for (const { stats } of await each([
      win('fallback', 0, 4, open(['missing', 'fc'])),
      // 5, 7, 9 → 11, 15, 19 → 55, 75, 95.
      win('table', 0, 4, table),
      win('bounded', 0, 4, { ...table, upper: 8 }),
      win('ranged', 0, 4, { ...table, max: 80 }),
      win('bit', 0, 2, digital(['din'], { bit: 2 })),
      win('inverted', 0, 2, digital(['din'], { bit: 2, invert: true })),
      win('validated', 0, 4, {
        ...table,
        validator: { ...digital([]), source: { column: 'ignition' } },
      }),
    ])) {
      expect(stats.get('fallback')?.initial).toBe(100);
      expect(stats.get('table')).toMatchObject({ initial: 55, final: 95, avg: 75 });
      expect(stats.get('bounded')).toMatchObject({ count: 2, max: 75 });
      expect(stats.get('ranged')).toMatchObject({ count: 2, max: 75 });
      expect(stats.get('bit')).toMatchObject({ initial: 1, final: 0, onSeconds: 60 });
      expect(stats.get('inverted')).toMatchObject({ initial: 0, final: 1, onSeconds: 60 });
      // Ignition off at minute 1 drops the reading taken then.
      expect(stats.get('validated')).toMatchObject({ count: 2, initial: 55, final: 95 });
    }
  });

  it('keeps overlapping windows of one unit apart', async () => {
    for (const { stats } of await each([
      win('a', 0, 2, open(['fc'])),
      win('b', 1, 4, open(['fc'])),
    ])) {
      expect(stats.get('a')).toMatchObject({ count: 3, delta: 20 });
      expect(stats.get('b')).toMatchObject({ count: 4, initial: 110, delta: 15 });
    }
  });
});
