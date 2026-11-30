/**
 * What a recalculation reads before it replaces anything (#202): a chunk holding more rows than one read returns is read to its end.
 */

import { describe, expect, it } from 'vitest';
import { tripRows } from '../tripRows.js';
import { at, reads, recalculationReadsFixture } from './recalculationReads.fixtures.js';
import { running } from './tripRecalculation.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
process.env.CLICKHOUSE_MOCK = 'false';
process.env.TELEMETRY_BACKEND = 'postgres';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Recalculation reads before it replaces', () => {
  recalculationReadsFixture('test-recalc-reads-chunks');

  it('pages a chunk past the read limit, with no row read twice or skipped', async () => {
    const { app, ident } = reads;
    const { readChunk } = await import('../../services/recalculation/readChunk.js');
    const rows = await readChunk(
      app.telemetry,
      [{ ident, from: at(30), to: at(36) }],
      at(30),
      at(36),
      50
    );
    expect(rows).toHaveLength(721);
    expect(new Set(rows.map((r) => r.timestamp)).size).toBe(721);
  });

  it('detects the same trips from 50-row pages as from one read', async () => {
    const { app, prisma, orgId, userId, vehicleId } = reads;
    const settled = await app.inject({
      method: 'PUT' as const,
      url: '/v1/analysis-profiles',
      headers: { 'x-test-org-id': orgId, 'x-test-user-id': userId, 'x-test-role': 'ADMIN' },
      payload: {
        kind: 'trip',
        scope: 'VEHICLE',
        vehicleId,
        config: { detection: ['speed'], idleTimeoutMs: 5 * 60_000 },
      },
    });
    expect(settled.statusCode).toBe(200);
    const { TripRecalculation } = await import('../../services/trip-detection/recalculation.js');
    const trips = async (rowLimit?: number) => {
      const status = await new TripRecalculation(app, rowLimit).run(
        orgId,
        running(vehicleId, at(30), at(36))
      );
      expect(status.error).toBeUndefined();
      return tripRows(prisma).findMany({
        where: { vehicleId, startTime: { gte: at(30) } },
        orderBy: { startTime: 'asc' },
        select: { startTime: true, endTime: true, distance: true },
      });
    };
    const whole = await trips();
    expect(whole.length).toBeGreaterThan(0);
    await prisma.event.deleteMany({ where: { vehicleId, timestamp: { gte: at(30) } } });
    await tripRows(prisma).deleteMany({ where: { vehicleId, startTime: { gte: at(30) } } });
    expect(await trips(50)).toEqual(whole);
  });
});
