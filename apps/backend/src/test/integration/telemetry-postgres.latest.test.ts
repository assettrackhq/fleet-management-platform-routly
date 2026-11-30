/**
 * Postgres telemetry backend integration tests: inserts and the latest position.
 *
 * Gated on RUN_INTEGRATION_TESTS, like the other suites in this directory.
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { point, postgresTelemetryFixture } from './telemetry-postgres.fixtures.js';

process.env.NODE_ENV = 'test';

const shouldRun = process.env.RUN_INTEGRATION_TESTS === 'true';
const describeIntegration = shouldRun ? describe : describe.skip;

const IDENT_A = 'pg-telemetry-latest-a';
const IDENT_B = 'pg-telemetry-latest-b';

describeIntegration('Postgres telemetry backend', () => {
  const ctx = postgresTelemetryFixture([IDENT_A, IDENT_B]);

  describe('insert', () => {
    it('stores a batch and is idempotent on redelivery', async () => {
      const batch = [point(IDENT_A, 0), point(IDENT_A, 1), point(IDENT_A, 2)];
      await ctx.telemetry.insertBatch(batch);
      // The webhook buffer is at-least-once, so the same batch can arrive twice.
      await ctx.telemetry.insertBatch(batch);

      const count = await ctx.prisma.telemetry.count({ where: { ident: IDENT_A } });
      expect(count).toBe(3);
    });

    it('clamps speed and wraps course exactly like the ClickHouse mapping', async () => {
      await ctx.telemetry.insertBatch([point(IDENT_A, 0, { speed: 9000, course: 450 })]);
      const row = await ctx.prisma.telemetry.findFirst({ where: { ident: IDENT_A } });
      // 255, not 500: the ceiling is what `speed UInt8` holds, and the point of
      // sharing messageRow between the two backends is that Postgres stores the
      // same number ClickHouse would.
      expect(row?.speed).toBe(255);
      expect(row?.course).toBe(90);
    });

    it('accepts an empty batch without touching the database', async () => {
      await expect(ctx.telemetry.insertBatch([])).resolves.toBeUndefined();
    });
  });

  describe('latest position', () => {
    beforeEach(async () => {
      await ctx.telemetry.insertBatch([
        point(IDENT_A, 0, { speed: 10 }),
        point(IDENT_A, 5, { speed: 55 }),
        point(IDENT_B, 3, { speed: 30 }),
      ]);
    });

    it('returns the newest point for one device', async () => {
      const row = await ctx.telemetry.getLatestPositionByIdent(IDENT_A);
      expect(row?.speed).toBe(55);
      // ClickHouse serialises DateTime64(3) as "YYYY-MM-DD HH:MM:SS.mmm".
      expect(row?.timestamp).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3}$/);
    });

    it('returns null for a device with no points', async () => {
      expect(await ctx.telemetry.getLatestPositionByIdent('nobody')).toBeNull();
    });

    it('returns one newest row per device in bulk (the LIMIT 1 BY equivalent)', async () => {
      const map = await ctx.telemetry.getLatestPositionsByIdentBulk([IDENT_A, IDENT_B]);
      expect(map.size).toBe(2);
      expect(map.get(IDENT_A)?.speed).toBe(55);
      expect(map.get(IDENT_B)?.speed).toBe(30);
    });

    it('ignores blank idents and de-duplicates the request list', async () => {
      const map = await ctx.telemetry.getLatestPositionsByIdentBulk([IDENT_A, ' ', IDENT_A, '']);
      expect(map.size).toBe(1);
    });

    it('returns an empty map when asked for nothing', async () => {
      expect((await ctx.telemetry.getLatestPositionsByIdentBulk([])).size).toBe(0);
    });
  });
});
