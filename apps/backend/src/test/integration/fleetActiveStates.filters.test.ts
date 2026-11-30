import { expect, it } from 'vitest';
import { describeIntegration, useFleetActiveStatesFixture } from './fleetActiveStates.fixtures.js';

/**
 * Active states integration: how `?state=` narrows the list and the live view.
 *
 * Telemetry is absent here, so every vehicle is offline — which is exactly
 * what makes the assertions deterministic: the derived `offline` state plus
 * whatever open intervals the test writes directly.
 */
describeIntegration('Fleet active states', () => {
  const ctx = useFleetActiveStatesFixture('filters');
  const { authHeaders } = ctx;

  it('maps system states onto the status filter and refuses unknown slugs', async () => {
    const moving = await ctx.app.inject({
      method: 'GET',
      url: '/v1/vehicles?state=moving&limit=50',
      headers: authHeaders(),
    });
    expect(moving.statusCode).toBe(200);
    expect(JSON.parse(moving.body).data).toEqual([]);

    const unknown = await ctx.app.inject({
      method: 'GET',
      url: '/v1/vehicles?state=nope&limit=50',
      headers: authHeaders(),
    });
    expect(unknown.statusCode).toBe(400);

    const conflict = await ctx.app.inject({
      method: 'GET',
      url: '/v1/vehicles?state=moving&status=offline&limit=50',
      headers: authHeaders(),
    });
    expect(conflict.statusCode).toBe(400);
  });

  it('resolves state= on the live view the same way the list does', async () => {
    const unknown = await ctx.app.inject({
      method: 'GET',
      url: '/v1/fleet/live?state=nope',
      headers: authHeaders(),
    });
    expect(unknown.statusCode).toBe(400);

    const offline = await ctx.prisma.eventTypeConfig.findUniqueOrThrow({
      where: { slug: 'offline' },
      select: { id: true, displayConfig: true },
    });
    try {
      // Hidden from both the map and the unit list, so it no longer appears
      // in `activeStates` — but it is still the vehicle's state, and
      // `/v1/vehicles?state=offline` still counts it.
      await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/admin/event-types/${offline.id}`,
        headers: authHeaders(),
        payload: { displayConfig: { showOnMap: false, showInUnitList: false } },
      });

      const live = await ctx.app.inject({
        method: 'GET',
        url: '/v1/fleet/live?state=offline',
        headers: authHeaders(),
      });
      expect(live.statusCode).toBe(200);
      expect(JSON.parse(live.body).total).toBe(2);

      const list = await ctx.app.inject({
        method: 'GET',
        url: '/v1/vehicles?state=offline&limit=50',
        headers: authHeaders(),
      });
      expect(JSON.parse(list.body).pagination.total).toBe(2);
    } finally {
      await ctx.prisma.eventTypeConfig.update({
        where: { id: offline.id },
        data: { displayConfig: offline.displayConfig ?? undefined },
      });
    }
  });

  it('keeps a system-state filter when the page is ordered by something else', async () => {
    // Any sort but ascending name routes the page through the bulk-sorted
    // path, which carries its own status filter. Nothing here has a position,
    // so everything is offline and `state=moving` must be empty either way.
    const sorted = await ctx.app.inject({
      method: 'GET',
      url: '/v1/vehicles?state=moving&sort=speed&limit=50',
      headers: authHeaders(),
    });
    expect(sorted.statusCode).toBe(200);
    const body = JSON.parse(sorted.body);
    expect(body.data).toEqual([]);
    expect(body.pagination.total).toBe(0);

    const offline = await ctx.app.inject({
      method: 'GET',
      url: '/v1/vehicles?state=offline&sort=speed&limit=50',
      headers: authHeaders(),
    });
    expect(JSON.parse(offline.body).pagination.total).toBe(2);
  });
});
