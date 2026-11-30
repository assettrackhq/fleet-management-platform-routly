import { describe, expect, it } from 'vitest';
import { describeIntegration, useFleetActiveStatesFixture } from './fleetActiveStates.fixtures.js';

describeIntegration('Fleet active states', () => {
  const ctx = useFleetActiveStatesFixture('guards');
  const { authHeaders } = ctx;

  describe('system event type guards', () => {
    it('locks the trigger of system states but leaves display editable', async () => {
      const moving = await ctx.prisma.eventTypeConfig.findUniqueOrThrow({
        where: { slug: 'moving' },
      });

      const locked = await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/admin/event-types/${moving.id}`,
        headers: authHeaders(),
        payload: { triggerType: 'RANGE' },
      });
      expect(locked.statusCode).toBe(403);

      const display = await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/admin/event-types/${moving.id}`,
        headers: authHeaders(),
        payload: { displayConfig: { priority: 11 } },
      });
      expect(display.statusCode).toBe(200);
      expect(JSON.parse(display.body).displayConfig).toMatchObject({ priority: 11 });
    });

    it('keeps the rest of the display when the colour is left automatic', async () => {
      const moving = await ctx.prisma.eventTypeConfig.findUniqueOrThrow({
        where: { slug: 'moving' },
      });

      // What the Display tab sends when the colour and icon selects are on
      // their "Automatic" option: an HTML select cannot hold null.
      const saved = await ctx.app.inject({
        method: 'PATCH',
        url: `/v1/admin/event-types/${moving.id}`,
        headers: authHeaders(),
        payload: {
          displayConfig: {
            showOnMap: false,
            showInUnitList: true,
            color: '',
            icon: '',
            priority: 30,
            holdMinutes: 0,
          },
        },
      });
      expect(saved.statusCode).toBe(200);

      const live = await ctx.app.inject({
        method: 'GET',
        url: '/v1/fleet/live',
        headers: authHeaders(),
      });
      // An org admin's display edit of a system type lands in the org's own
      // override (#146); the global default stays as it was.
      const override = await ctx.prisma.eventTypeDisplayOverride.findUniqueOrThrow({
        where: {
          organizationId_eventTypeId: { organizationId: ctx.testOrgId, eventTypeId: moving.id },
        },
        select: { displayConfig: true },
      });
      expect(override.displayConfig).toMatchObject({ priority: 30, showOnMap: false, color: null });
      const global = await ctx.prisma.eventTypeConfig.findUniqueOrThrow({
        where: { id: moving.id },
        select: { displayConfig: true },
      });
      expect(global.displayConfig).toEqual(moving.displayConfig);
      expect(live.statusCode).toBe(200);
    });

    it('refuses custom types under system slugs', async () => {
      for (const slug of ['moving', 'in-geofence', 'in_geofence']) {
        const response = await ctx.app.inject({
          method: 'POST',
          url: '/v1/admin/event-types',
          headers: authHeaders(),
          payload: {
            name: 'Shadow',
            slug,
            triggerType: 'THRESHOLD',
            triggerConfig: {},
          },
        });
        expect(response.statusCode).toBe(400);
      }
    });
  });
});
