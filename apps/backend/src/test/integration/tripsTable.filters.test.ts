import { expect, it } from 'vitest';
import { tripRows } from '../tripRows.js';
import { describeIntegration, T, useTripsTableFixture } from './tripsTable.fixtures.js';

/**
 * The trips table reads filters and order from the server.
 *
 * A group names its whole subtree, every sortable column orders in the
 * database (the computed score stays out), and a minimum distance floors
 * the list — all scoped to the caller's organisation.
 */
describeIntegration('Trips list filters and order', () => {
  const ctx = useTripsTableFixture('filters');
  const { get, headers, scopedHeaders } = ctx;

  it('filters by group including sub-groups', async () => {
    const body = await get(`/v1/trips?groupId=${ctx.northId}`);
    expect(body.data).toHaveLength(2);
    expect(body.data.map((row) => row.vehicleId).sort()).toEqual(
      [ctx.truckAId, ctx.truckBId].sort()
    );
  });

  it('filters by the child group alone', async () => {
    const body = await get(`/v1/trips?groupId=${ctx.depotId}`);
    expect(body.data).toHaveLength(1);
    expect(body.data[0].vehicleId).toBe(ctx.truckAId);
  });

  it('filters by driver and by minimum distance', async () => {
    const byDriver = await get(`/v1/trips?driverId=${ctx.annaId}`);
    expect(byDriver.data.map((row) => row.vehicleId)).toEqual([ctx.truckAId]);

    const far = await get('/v1/trips?minDistance=100');
    expect(far.data.map((row) => row.vehicleId)).toEqual([ctx.truckAId]);
  });

  it('orders by every sortable column, both ways, and refuses the ones it dropped', async () => {
    const names = (rows: Array<Record<string, unknown>>) =>
      rows.map((row) => row.vehicleId as string);

    const byDistance = await get('/v1/trips?sort=distance&dir=desc');
    expect(names(byDistance.data)).toEqual([ctx.truckAId, ctx.truckBId, ctx.vanId]);

    const byDistanceAsc = await get('/v1/trips?sort=distance&dir=asc');
    expect(names(byDistanceAsc.data)).toEqual([ctx.vanId, ctx.truckBId, ctx.truckAId]);

    const byEnd = await get('/v1/trips?sort=endTime&dir=asc');
    expect(names(byEnd.data)).toEqual([ctx.truckAId, ctx.truckBId, ctx.vanId]);

    const byDuration = await get('/v1/trips?sort=duration&dir=desc');
    expect(names(byDuration.data)).toEqual([ctx.truckAId, ctx.truckBId, ctx.vanId]);

    const bySpeed = await get('/v1/trips?sort=maxSpeed&dir=asc');
    expect(names(bySpeed.data)).toEqual([ctx.vanId, ctx.truckBId, ctx.truckAId]);

    const byStart = await get('/v1/trips?sort=startTime&dir=desc&limit=2');
    expect(names(byStart.data)).toEqual([ctx.vanId, ctx.truckBId]);
    const byStartPage2 = await get(
      `/v1/trips?sort=startTime&dir=desc&limit=2&cursor=${byStart.nextCursor}`
    );
    expect(names(byStartPage2.data)).toEqual([ctx.truckAId]);
    expect(byStartPage2.nextCursor).toBeNull();

    // Oldest first walks the same index backwards.
    const byStartAsc = await get('/v1/trips?sort=startTime&dir=asc&limit=2');
    expect(names(byStartAsc.data)).toEqual([ctx.truckAId, ctx.truckBId]);
    const byStartAscPage2 = await get(
      `/v1/trips?sort=startTime&dir=asc&limit=2&cursor=${byStartAsc.nextCursor}`
    );
    expect(names(byStartAscPage2.data)).toEqual([ctx.vanId]);
  });

  it('does not sort by a joined, trip_detail or nullable column', async () => {
    for (const sort of ['vehicle', 'driver', 'tripType', 'from', 'to', 'fuelUsed']) {
      const response = await ctx.app.inject({
        method: 'GET',
        url: `/v1/trips?sort=${sort}`,
        headers: headers(),
      });
      expect(response.statusCode, sort).toBe(400);
    }
  });

  it('pages a tie without repeating or losing a row', async () => {
    // Two trips the sort key cannot tell apart: the lead column alone leaves
    // the page boundary to the engine, so each page is free to answer with
    // the same row and drop the other.
    const tied = await tripRows(ctx.prisma).createManyAndReturn({
      data: [ctx.truckAId, ctx.truckBId].map((vehicleId, index) => ({
        organizationId: ctx.orgId,
        vehicleId,
        startTime: T('2026-10-04T05:00:00Z'),
        endTime: T('2026-10-04T05:30:00Z'),
        distance: 77,
        duration: 1800,
        maxSpeed: 70 + index,
        avgSpeed: 50,
        tripType: 'BUSINESS' as const,
      })),
      select: { id: true },
    });
    const tiedIds = tied.map((row) => row.id);
    try {
      const first = await get('/v1/trips?sort=distance&dir=desc&minDistance=77&limit=1');
      const second = await get(
        `/v1/trips?sort=distance&dir=desc&minDistance=77&limit=1&cursor=${first.nextCursor}`
      );
      const seen = [...first.data, ...second.data].map((row) => row.id as string);
      expect(seen.filter((id) => tiedIds.includes(id))).toHaveLength(1);
      expect(new Set(seen).size).toBe(seen.length);
    } finally {
      await tripRows(ctx.prisma).deleteMany({ where: { id: { in: tiedIds } } });
    }
  });

  it('cannot widen a grant with a group filter', async () => {
    // Truck A sits in the depot under North; the caller is granted Truck B
    // only. Asking for North must not bring the truck they cannot see.
    const body = await get(`/v1/trips?groupId=${ctx.northId}`, scopedHeaders());
    expect(body.data.map((row) => row.vehicleId)).toEqual([ctx.truckBId]);
    expect(body.data).toHaveLength(1);

    const all = await get('/v1/trips', scopedHeaders());
    expect(all.data.map((row) => row.vehicleId)).toEqual([ctx.truckBId]);
  });
});
