/**
 * Postgres telemetry backend integration tests: tracks and ranges.
 *
 * Gated on RUN_INTEGRATION_TESTS, like the other suites in this directory.
 */

import { parseTelemetryTimestamp } from '@routly/shared';
import { describe, expect, it } from 'vitest';
import { at, point, postgresTelemetryFixture } from './telemetry-postgres.fixtures.js';

process.env.NODE_ENV = 'test';

const shouldRun = process.env.RUN_INTEGRATION_TESTS === 'true';
const describeIntegration = shouldRun ? describe : describe.skip;

const IDENT_A = 'pg-telemetry-track-a';
const IDENT_B = 'pg-telemetry-track-b';

describeIntegration('Postgres telemetry backend', () => {
  const ctx = postgresTelemetryFixture([IDENT_A, IDENT_B]);

  describe('track', () => {
    it('returns points in time order and skips null-island coordinates', async () => {
      await ctx.telemetry.insertBatch([
        point(IDENT_A, 2),
        point(IDENT_A, 0),
        point(IDENT_A, 1, { lat: 0, lon: 0 }),
      ]);

      const track = await ctx.telemetry.getTrackByIdent(IDENT_A, at(-1), at(10));
      expect(track).toHaveLength(2);
      expect(track[0].timestamp < track[1].timestamp).toBe(true);
    });

    it('thins long ranges instead of truncating to the first points', async () => {
      const many = Array.from({ length: 200 }, (_, i) => point(IDENT_A, i * 30));
      await ctx.telemetry.insertBatch(many);

      // 200 points over ~100h: sampling keeps roughly every 5th.
      const sampled = await ctx.telemetry.getTrackByIdent(IDENT_A, at(-1), at(200 * 30), {
        sampling: true,
      });
      const full = await ctx.telemetry.getTrackByIdent(IDENT_A, at(-1), at(200 * 30), {
        sampling: false,
      });

      expect(full).toHaveLength(200);
      expect(sampled.length).toBeLessThan(full.length);

      // The point of thinning is coverage: the kept points must span the whole
      // window rather than stopping early the way a plain LIMIT would. Sampling
      // keeps rows where rn % N = 1, so the very last row only survives when its
      // index happens to match — assert reach, not an exact final timestamp.
      const lastSampled = parseTelemetryTimestamp(sampled[sampled.length - 1].timestamp)!.getTime();
      const first = parseTelemetryTimestamp(full[0].timestamp)!.getTime();
      const last = parseTelemetryTimestamp(full[full.length - 1].timestamp)!.getTime();
      const covered = (lastSampled - first) / (last - first);
      expect(covered).toBeGreaterThan(0.95);

      // Samples are evenly spaced, not clustered.
      expect(sampled[1].timestamp).not.toBe(full[1].timestamp);
    });

    it('honours an explicit limit', async () => {
      await ctx.telemetry.insertBatch(Array.from({ length: 20 }, (_, i) => point(IDENT_A, i)));
      const track = await ctx.telemetry.getTrackByIdent(IDENT_A, at(-1), at(100), {
        limit: 5,
        sampling: false,
      });
      expect(track).toHaveLength(5);
    });
  });

  describe('range', () => {
    it('returns only points inside the window, oldest first', async () => {
      await ctx.telemetry.insertBatch([point(IDENT_A, 0), point(IDENT_A, 10), point(IDENT_A, 20)]);
      const rows = await ctx.telemetry.getRange(IDENT_A, at(5), at(15));
      expect(rows).toHaveLength(1);
      expect(rows[0].mileage).toBe(0);
    });
  });
});
