import { expect, it } from 'vitest';
import { describeIntegration, useActivitiesFixture } from './activities.fixtures.js';

/**
 * Activity query integration tests: filters.
 *
 * The parts unit tests cannot answer: whether the filters intersect rather than
 * replace one another (a grant must never be widened by naming a vehicle) and
 * the JSON-path match on the metrics payload.
 */
describeIntegration('Activity queries', () => {
  const ctx = useActivitiesFixture('filters');
  const { get } = ctx;

  it('covers the group subtree, not one level', async () => {
    // The truck is in a child of North; a one-level filter would miss it.
    const body = await get(`/v1/activities?groupId=${ctx.northId}`);

    expect(body.pagination.total).toBe(3);
    expect(new Set(body.data.map((a: { vehicleId: string }) => a.vehicleId))).toEqual(
      new Set([ctx.truckId])
    );
  });

  it('intersects filters rather than letting one replace another', async () => {
    const body = await get(`/v1/activities?groupId=${ctx.northId}&vehicleId=${ctx.vanId}`);

    // The van is not in that group. Naming it must not pull it in.
    expect(body.pagination.total).toBe(0);
  });

  it('separates open intervals from closed ones', async () => {
    expect((await get('/v1/activities?active=true')).pagination.total).toBe(1);
    expect((await get('/v1/activities?active=false')).pagination.total).toBe(3);
    expect((await get('/v1/activities')).pagination.total).toBe(4);
  });

  it('finds an interval by the geofence its metrics name', async () => {
    const body = await get(`/v1/activities?geofenceId=${ctx.depotId}`);

    expect(body.pagination.total).toBe(1);
    expect(body.data[0].type).toBe('geofence-visit');
  });

  it('compares counter values as numbers, not as the text they are written in', async () => {
    // The trip covered 9 km and the speeding stretch 120. Compared as strings,
    // "9" > "50" and this returns the trip — which is why the fixture uses 9.
    const over = await get('/v1/activities?metric=distance:gte:50');

    expect(over.data.map((a: { type: string }) => a.type)).toEqual(['speeding']);

    const under = await get('/v1/activities?metric=distance:lt:50');

    expect(under.data.map((a: { type: string }) => a.type)).toEqual(['trip']);
  });

  it('intersects two comparisons instead of keeping only the last', async () => {
    // Both are conditions on `metrics`, and a `where` object holds one. Written
    // side by side the first would vanish and this would answer a different
    // question — every row over 100 km/h, which is both of them.
    const body = await get('/v1/activities?metric=maxSpeed:gt:100,duration:gt:600');

    expect(body.pagination.total).toBe(0);
  });

  it('narrows the summary by the same comparison', async () => {
    const body = await get('/v1/activities/summary?metric=duration:gte:3600');

    expect(body.data).toEqual([{ type: 'trip', count: 1, totalSeconds: 3600, open: 0 }]);
  });

  it('rejects a comparison it cannot parse rather than ignoring it', async () => {
    // Silently dropping it would answer with every row, which reads as "there
    // is nothing over that threshold" — the opposite of the truth.
    const response = await ctx.app.inject({
      method: 'GET',
      url: '/v1/activities?metric=distance:roughly:50',
      headers: ctx.headers(),
    });

    expect(response.statusCode).toBe(400);
  });
});
