import { expect, it } from 'vitest';
import { describeIntegration, ids, useFleetMultiStateFixture } from './fleetMultiState.fixtures.js';

/**
 * Several `state=` slugs at once: a vehicle holding any of them matches, on
 * the list, its previous/next walk, the live view and the summary alike.
 *
 * Telemetry is absent here, so every vehicle is offline and none is moving;
 * the open geofence visit written below is the only other state anything
 * holds. That keeps each answer exact: `moving,in-geofence` is the visitor
 * alone, `offline,in-geofence` is everybody, never the intersection.
 */
describeIntegration('Fleet filter by several states', () => {
  const ctx = useFleetMultiStateFixture('union');
  const { get } = ctx;

  it('matches any listed state on the list, the live view and the summary', async () => {
    for (const query of ['state=moving,in-geofence', 'state=moving&state=in-geofence']) {
      const list = await get(`/v1/vehicles?${query}&limit=50`);
      expect(list.status).toBe(200);
      expect(ids(list.body.data)).toEqual([ctx.visitor]);
      expect(list.body.pagination.total).toBe(1);

      const live = await get(`/v1/fleet/live?${query}`);
      expect(live.status).toBe(200);
      expect(ids(live.body.vehicles)).toEqual([ctx.visitor]);

      const summary = await get(`/v1/vehicles/summary?${query}`);
      expect(summary.status).toBe(200);
      expect(summary.body.total).toBe(1);
    }
  });

  it('is a union, not an intersection', async () => {
    const list = await get('/v1/vehicles?state=offline,in-geofence&limit=50');
    expect(ids(list.body.data)).toEqual(ctx.all);

    const live = await get('/v1/fleet/live?state=in-geofence,offline');
    expect(ids(live.body.vehicles)).toEqual(ctx.all);

    const summary = await get('/v1/vehicles/summary?state=offline,in-geofence');
    expect(summary.body.total).toBe(3);
  });

  it('keeps the union on the sorted and reversed pages', async () => {
    // Anything but ascending name order takes the bulk-sorted path, which
    // applies the match itself rather than through the name-ordered scan.
    const sorted = await get('/v1/vehicles?state=moving,in-geofence&sort=speed&limit=50');
    expect(ids(sorted.body.data)).toEqual([ctx.visitor]);

    const reversed = await get('/v1/vehicles?state=parked,in-geofence&dir=desc&limit=50');
    expect(ids(reversed.body.data)).toEqual([ctx.visitor]);
  });

  it('walks previous/next over the same rows', async () => {
    const inside = await get(`/v1/vehicles/${ctx.visitor}/neighbours?state=moving,in-geofence`);
    expect(inside.status).toBe(200);
    expect(inside.body).toMatchObject({ position: 1, total: 1, previousId: null, nextId: null });

    const outside = await get(
      `/v1/vehicles/${ctx.all[0]}/neighbours?state=moving&state=in-geofence`
    );
    expect(outside.body).toMatchObject({ position: null, total: 1 });
  });

  it('still reads one slug and the old status filter', async () => {
    const single = await get('/v1/vehicles?state=in-geofence&limit=50');
    expect(ids(single.body.data)).toEqual([ctx.visitor]);

    const status = await get('/v1/vehicles?status=offline&limit=50');
    expect(status.body.pagination.total).toBe(3);
  });

  it('holds status= beside the list, and refuses a status the list contradicts', async () => {
    const both = await get('/v1/vehicles?status=offline&state=in-geofence,offline&limit=50');
    expect(both.body.pagination.total).toBe(3);

    const held = await get('/v1/vehicles?status=offline&state=in-geofence&limit=50');
    expect(ids(held.body.data)).toEqual([ctx.visitor]);

    const conflict = await get('/v1/vehicles?status=offline&state=moving,in-geofence&limit=50');
    expect(conflict.status).toBe(400);
  });
});
