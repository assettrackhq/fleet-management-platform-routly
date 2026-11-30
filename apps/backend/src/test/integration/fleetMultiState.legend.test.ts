import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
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
  const ctx = useFleetMultiStateFixture('legend');
  const { get } = ctx;

  it('counts the summary per unit-list state, in the legend order', async () => {
    const summary = await get('/v1/vehicles/summary');
    expect(summary.status).toBe(200);
    const counts = new Map<string, number>(
      summary.body.stateCounts.map((entry: { slug: string; count: number }) => [
        entry.slug,
        entry.count,
      ])
    );
    expect(counts.get('offline')).toBe(3);
    expect(counts.get('in-geofence')).toBe(1);
    expect(counts.get('moving')).toBe(0);
    expect(counts.get('idling')).toBe(0);

    const live = await get('/v1/fleet/live');
    const listed = live.body.states
      .filter((state: { showInUnitList: boolean }) => state.showInUnitList)
      .map((state: { slug: string }) => state.slug);
    expect(summary.body.stateCounts.map((entry: { slug: string }) => entry.slug)).toEqual(listed);

    // Narrowed by state, the counts describe the narrowed set.
    const narrowed = await get('/v1/vehicles/summary?state=in-geofence');
    const offline = narrowed.body.stateCounts.find(
      (entry: { slug: string }) => entry.slug === 'offline'
    );
    expect(offline.count).toBe(1);
  });

  describe('a POINT type that holds after its event', () => {
    const slug = 'itest-held-panic';
    let typeId: string;

    beforeAll(async () => {
      const type = await ctx.prisma.eventTypeConfig.upsert({
        where: { slug },
        update: {},
        create: {
          name: 'Itest panic',
          slug,
          triggerType: 'DIGITAL_INPUT',
          triggerConfig: { inputNumber: 3, triggerOn: 'on' },
          stateMode: 'POINT',
          displayConfig: {
            showOnMap: true,
            showInUnitList: true,
            color: 'event-red',
            priority: 45,
            holdMinutes: 15,
          },
        },
      });
      typeId = type.id;
    });

    afterAll(async () => {
      if (typeId) await ctx.prisma.eventTypeConfig.delete({ where: { id: typeId } });
    });

    beforeEach(async () => {
      const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);
      await ctx.prisma.event.createMany({
        data: [
          // Held: the last event, two minutes into a fifteen-minute hold.
          {
            organizationId: ctx.testOrgId,
            vehicleId: ctx.all[0] as string,
            type: 'ITEST_HELD_PANIC',
            timestamp: minutesAgo(2),
          },
          // Expired: the same event, past its hold.
          {
            organizationId: ctx.testOrgId,
            vehicleId: ctx.all[2] as string,
            type: 'ITEST_HELD_PANIC',
            timestamp: minutesAgo(30),
          },
        ],
      });
    });

    it('filters list, live, summary and previous/next by it, as the board shows it', async () => {
      const held = ctx.all[0] as string;
      const list = await get(`/v1/vehicles?state=${slug}&limit=50`);
      expect(list.status).toBe(200);
      expect(ids(list.body.data)).toEqual([held]);

      const live = await get(`/v1/fleet/live?state=${slug}`);
      expect(live.status).toBe(200);
      expect(ids(live.body.vehicles)).toEqual([held]);
      const row = live.body.vehicles[0];
      expect(row.activeStates.map((state: { slug: string }) => state.slug)).toContain(slug);

      const summary = await get(`/v1/vehicles/summary?state=${slug}`);
      expect(summary.body.total).toBe(1);
      const counted = summary.body.stateCounts.find(
        (entry: { slug: string }) => entry.slug === slug
      );
      expect(counted.count).toBe(1);

      const neighbours = await get(`/v1/vehicles/${held}/neighbours?state=${slug}`);
      expect(neighbours.body).toMatchObject({ position: 1, total: 1 });
    });

    it('combines with the other kinds as any of them', async () => {
      const union = await get(`/v1/vehicles?state=${slug},in-geofence&sort=speed&limit=50`);
      expect(ids(union.body.data).sort()).toEqual([ctx.all[0], ctx.visitor].sort());

      const withStatus = await get(`/v1/fleet/live?state=${slug},moving`);
      expect(ids(withStatus.body.vehicles)).toEqual([ctx.all[0]]);
    });
  });

  it('refuses an unknown slug anywhere in the list', async () => {
    expect((await get('/v1/vehicles?state=in-geofence,nope&limit=50')).status).toBe(400);
    expect((await get('/v1/fleet/live?state=nope&state=moving')).status).toBe(400);
    expect((await get('/v1/vehicles/summary?state=moving,nope')).status).toBe(400);
  });
});
