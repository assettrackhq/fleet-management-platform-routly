/**
 * What a recalculation reads before it replaces anything (#202): a period past retention is refused, and a window with no telemetry keeps what is stored.
 */

import { describe, expect, it } from 'vitest';
import { tripRows } from '../tripRows.js';
import { at, DAY, reads, recalculationReadsFixture } from './recalculationReads.fixtures.js';
import { running } from './tripRecalculation.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
process.env.CLICKHOUSE_MOCK = 'false';
process.env.TELEMETRY_BACKEND = 'postgres';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Recalculation reads before it replaces', () => {
  recalculationReadsFixture('test-recalc-reads-window');

  it.each(['/v1/trips/recalculations', '/v1/fuel/recalculations'])(
    '%s refuses a period that starts before telemetry retention',
    async (url) => {
      const { app, orgId, userId, vehicleId } = reads;
      const now = Date.now();
      const res = await app.inject({
        method: 'POST' as const,
        url,
        headers: { 'x-test-org-id': orgId, 'x-test-user-id': userId, 'x-test-role': 'ADMIN' },
        payload: {
          vehicleId,
          from: new Date(now - 30 * DAY).toISOString(),
          to: new Date(now - 25 * DAY).toISOString(),
        },
      });
      expect(res.statusCode).toBe(400);
      expect(res.json().detail).toContain('a period that starts earlier');
    }
  );

  it('keeps the trips and fuel events of a window with no telemetry', async () => {
    const { app, prisma, orgId, vehicleId } = reads;
    const tripId = '01900000-0002-7000-8000-000000000001';
    await tripRows(prisma).create({
      data: {
        organizationId: orgId,
        id: tripId,
        vehicleId,
        startTime: at(9),
        endTime: at(9.5),
        distance: 12,
        duration: 1800,
        maxSpeed: 60,
        avgSpeed: 24,
      },
    });
    await prisma.event.createMany({
      data: [
        {
          organizationId: orgId,
          id: '318881b1-4d63-537a-a617-b13a38e1c0fa',
          vehicleId,
          type: 'TRIP_START',
          timestamp: at(9),
        },
        {
          organizationId: orgId,
          id: '628163ee-584c-5cc5-b8c0-4c53f69bb7eb',
          vehicleId,
          type: 'TRIP_END',
          timestamp: at(9.5),
          data: { startTimestamp: at(9).toISOString(), distance: 12 },
        },
        {
          organizationId: orgId,
          id: 'eee04f67-ba94-5d94-90ad-30fcd4d6eb05',
          vehicleId,
          type: 'FUEL_FILL',
          timestamp: at(11),
          data: { amount: 40 },
        },
      ],
    });

    const { TripRecalculation } = await import('../../services/trip-detection/recalculation.js');
    const { FuelRecalculation } = await import('../../services/fuel/recalculation.js');
    for (const job of [new TripRecalculation(app), new FuelRecalculation(app)]) {
      const status = await job.run(orgId, running(vehicleId, at(6), at(18)));
      expect(status.error).toBeUndefined();
      expect(status.state).toBe('done');
      expect(status.eventsRemoved).toBe(0);
    }

    expect(await tripRows(prisma).findUnique({ where: { id: tripId } })).not.toBeNull();
    const kept = await prisma.event.findMany({
      where: { vehicleId },
      orderBy: { timestamp: 'asc' },
    });
    expect(kept.map((e) => e.id)).toEqual([
      '318881b1-4d63-537a-a617-b13a38e1c0fa',
      '628163ee-584c-5cc5-b8c0-4c53f69bb7eb',
      'eee04f67-ba94-5d94-90ad-30fcd4d6eb05',
    ]);
  });
});
