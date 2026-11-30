/**
 * Sensor statistics over intervals (#265): counters and states.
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

  it('sums a counter forwards across a reset, and across a gap', async () => {
    for (const { stats } of await each([
      win('reset', 0, 4, open(['fc'])),
      win('gap', 0, 60, open(['fc'])),
    ])) {
      // 100 → 110 → 120, reset to 3 (that step counts 0), → 8.
      expect(stats.get('reset')).toMatchObject({
        count: 5,
        initial: 100,
        final: 8,
        min: 3,
        max: 120,
        delta: 25,
      });
      // A counter keeps counting while the device is silent: 8 → 20 → 25.
      expect(stats.get('gap')?.delta).toBe(42);
    }
  });

  it('holds a state until the next message, and not across a gap past 15 minutes', async () => {
    for (const { stats } of await each([
      win('door', 0, 60, digital(['door'])),
      win('ignition', 0, 4, { ...digital([]), source: { column: 'ignition' } }),
    ])) {
      // On at 1 and 2: two minutes. On at 30, silent until 60: not counted.
      expect(stats.get('door')?.onSeconds).toBe(120);
      // Off only from minute 1 to 2.
      expect(stats.get('ignition')?.onSeconds).toBe(180);
    }
  });

  it('counts a window that starts mid-state from its first message', async () => {
    for (const { stats } of await each([win('mid', 1.5, 4, digital(['door']))])) {
      // The door was on since minute 1; this window sees it from minute 2.
      expect(stats.get('mid')).toMatchObject({ count: 3, onSeconds: 60 });
    }
  });
});
