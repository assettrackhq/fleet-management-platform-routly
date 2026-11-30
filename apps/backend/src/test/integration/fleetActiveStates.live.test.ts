import { expect, it } from 'vitest';
import { describeIntegration, useFleetActiveStatesFixture } from './fleetActiveStates.fixtures.js';

/**
 * Active states integration: what `/v1/fleet/live` draws per vehicle and the state filter.
 *
 * Telemetry is absent here, so every vehicle is offline — which is exactly
 * what makes the assertions deterministic: the derived `offline` state plus
 * whatever open intervals the test writes directly.
 */
describeIntegration('Fleet active states', () => {
  const ctx = useFleetActiveStatesFixture('live');
  const { authHeaders } = ctx;

  it('carries the derived offline state with its display', async () => {
    const response = await ctx.app.inject({
      method: 'GET',
      url: '/v1/fleet/live',
      headers: authHeaders(),
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.vehicles).toHaveLength(2);
    for (const vehicle of body.vehicles) {
      // The old field stays exactly as it was for the mobile ctx.app and API users.
      expect(vehicle.status).toBe('offline');
      const slugs = vehicle.activeStates.map((state: { slug: string }) => state.slug);
      expect(slugs).toContain('offline');
      expect(vehicle.primaryState.slug).toBe('offline');
      expect(vehicle.primaryState.color).toBe('event-red');
    }
  });

  it('reads in-geofence from open visits, above parked but below offline', async () => {
    const [a] = await ctx.vehicleIds();
    await ctx.prisma.activity.create({
      data: {
        organizationId: ctx.testOrgId,
        vehicleId: a,
        type: 'geofence-visit',
        begin: new Date('2026-10-07T11:00:00Z'),
      },
    });

    const response = await ctx.app.inject({
      method: 'GET',
      url: '/v1/fleet/live',
      headers: authHeaders(),
    });

    const body = JSON.parse(response.body);
    const van = body.vehicles.find((vehicle: { id: string }) => vehicle.id === a);
    const slugs = van.activeStates.map((state: { slug: string }) => state.slug);
    expect(slugs).toEqual(['offline', 'in-geofence']);
    expect(van.primaryState.slug).toBe('offline');
    const geo = van.activeStates.find((state: { slug: string }) => state.slug === 'in-geofence');
    expect(geo.since).toBe('2026-10-07T11:00:00.000Z');
  });

  it('filters live, list and summary by state slug', async () => {
    const [a, b] = await ctx.vehicleIds();
    await ctx.prisma.activity.create({
      data: {
        organizationId: ctx.testOrgId,
        vehicleId: a,
        type: 'geofence-visit',
        begin: new Date(),
      },
    });

    const live = await ctx.app.inject({
      method: 'GET',
      url: '/v1/fleet/live?state=in-geofence',
      headers: authHeaders(),
    });
    expect(live.statusCode).toBe(200);
    expect(JSON.parse(live.body).vehicles.map((v: { id: string }) => v.id)).toEqual([a]);

    const list = await ctx.app.inject({
      method: 'GET',
      url: '/v1/vehicles?state=in-geofence&limit=50',
      headers: authHeaders(),
    });
    expect(list.statusCode).toBe(200);
    const listBody = JSON.parse(list.body);
    expect(listBody.data.map((v: { id: string }) => v.id)).toEqual([a]);
    expect(listBody.pagination.total).toBe(1);

    const summary = await ctx.app.inject({
      method: 'GET',
      url: '/v1/vehicles/summary?state=in-geofence',
      headers: authHeaders(),
    });
    expect(summary.statusCode).toBe(200);
    expect(JSON.parse(summary.body).total).toBe(1);
    expect(b).toBeDefined();
  });
});
