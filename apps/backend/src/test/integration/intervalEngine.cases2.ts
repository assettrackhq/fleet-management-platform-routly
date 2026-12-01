import { IntervalEngine } from 'fleet-telematics-analytics';
import { expect, it } from 'vitest';
import { routlyContext } from '../../services/calculators/routlyContext.js';
import { app, message, orgId, prisma, vehicleId } from './intervalEngine.fixture.js';
export function cases2() {
  /**
   * The case partitioning exists for. One state per calculator per vehicle can
   * only say "inside something", so a vehicle crossing from one depot to the
   * next produced one endless visit instead of two.
   */
  it('closes one visit and opens another when a vehicle changes geofence', async () => {
    const depot = await prisma.geofence.create({
      data: {
        name: 'Depot',
        organizationId: orgId,
        type: 'CIRCLE',
        centerLat: 59.33,
        centerLon: 18.06,
        radius: 500,
        isActive: true,
      },
    });
    const yard = await prisma.geofence.create({
      data: {
        name: 'Yard',
        organizationId: orgId,
        type: 'CIRCLE',
        centerLat: 59.4,
        centerLon: 18.06,
        radius: 500,
        isActive: true,
      },
    });
    // Written past the store, so ingest's copy of the zones is stale.
    await app.cache.invalidatePattern('ingest:*');

    const at = (minute: number, lat: number) => ({
      ...message(minute, 0),
      lat,
      lon: 18.06,
    });

    try {
      await new IntervalEngine(routlyContext(app)).process([
        {
          vehicleId,
          organizationId: orgId,
          messages: [
            // Five minutes in the depot.
            at(0, 59.33),
            at(2, 59.331),
            at(5, 59.331),
            // Out, and three minutes later into the yard for five more.
            at(8, 59.37),
            at(10, 59.4),
            at(13, 59.401),
            at(16, 59.401),
            // Out again, long enough for the second visit to close.
            at(20, 59.45),
            at(25, 59.45),
          ] as never,
        },
      ]);

      const visits = await prisma.activity.findMany({
        where: { vehicleId, type: 'geofence-visit' },
        orderBy: { begin: 'asc' },
      });

      expect(visits.map((visit) => visit.partition)).toEqual([depot.id, yard.id]);
      // Each is its own span, not one that started at the depot and ended at
      // the yard with everything in between.
      expect(visits[0].end!.getTime()).toBeLessThan(visits[1].begin.getTime());
    } finally {
      await prisma.activity.deleteMany({ where: { vehicleId } });
      await prisma.geofence.deleteMany({ where: { organizationId: orgId } });
    }
  });

  it('writes nothing for a fleet whose calculators never activate', async () => {
    await new IntervalEngine(routlyContext(app)).process([
      {
        vehicleId,
        organizationId: orgId,
        messages: [message(0, 0), message(1, 0), message(2, 0)] as never,
      },
    ]);

    expect(await prisma.activity.count({ where: { vehicleId } })).toBe(0);
  });
}
