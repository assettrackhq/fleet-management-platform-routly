/**
 * Alerts pipeline integration tests.
 *
 * The parts that only a real database can answer: the unique index that turns
 * the dedupe window into a guarantee, the group-scope match against a real
 * tree, and whether the delivery rows a raised alert leaves behind say what
 * actually happened. A previous configurable-settings feature shipped with a
 * missing enum mapping that unit tests could not see and a live write caught
 * immediately; this is the same class of bug.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { AlertPipeline } from '../../services/alerts/AlertPipeline.js';
import {
  DEPOT_POSITION,
  describeIntegration,
  FAR_AWAY,
  useAlertsFixture,
} from './alerts.fixtures.js';

describeIntegration('Alerts integration', () => {
  const ctx = useAlertsFixture('pipeline');
  const { raise, createRule } = ctx;

  describe('pipeline', () => {
    it('raises nothing when no rule wants the event', async () => {
      expect(await raise()).toEqual({ raised: 0, suppressed: 0 });
    });

    it('raises an alert and records what it tried to deliver', async () => {
      await createRule({ notifyInApp: true, notifyEmail: false, notifyWebhook: true });

      expect((await raise()).raised).toBe(1);

      const alert = await ctx.prisma.alert.findFirstOrThrow({
        where: { organizationId: ctx.orgId },
        include: { deliveries: true },
      });

      expect(alert.status).toBe('NEW');
      const byChannel = Object.fromEntries(alert.deliveries.map((d) => [d.channel, d.status]));
      expect(byChannel.IN_APP).toBe('SENT');
      // Nothing is subscribed in this fixture, and that is a fact worth
      // storing: it is the difference between "not told" and "never fired".
      expect(byChannel.WEBHOOK).toBe('SKIPPED');
    });

    it('records a closed trip as the alert source, not an event, and raises it once', async () => {
      await createRule({ dedupeWindowSec: 0 });
      const tripId = randomUUID();

      expect((await raise({ id: tripId, source: 'activity' })).raised).toBe(1);
      expect((await raise({ id: tripId, source: 'activity' })).suppressed).toBe(1);

      const alert = await ctx.prisma.alert.findFirstOrThrow({
        where: { organizationId: ctx.orgId },
      });
      expect(alert).toMatchObject({ activityId: tripId, eventId: null });
    });

    it('suppresses a repeat inside the window and lets the next one through', async () => {
      await createRule({ dedupeWindowSec: 300 });

      expect((await raise({ timestamp: new Date('2026-08-26T10:00:00Z') })).raised).toBe(1);
      expect(
        (await raise({ id: 'evt-b', timestamp: new Date('2026-08-26T10:04:00Z') })).suppressed
      ).toBe(1);
      expect(
        (await raise({ id: 'evt-c', timestamp: new Date('2026-08-26T10:06:00Z') })).raised
      ).toBe(1);

      expect(await ctx.prisma.alert.count({ where: { organizationId: ctx.orgId } })).toBe(2);
    });

    it('does not send again for a repeat that shares a batch with a new alert', async () => {
      const { app, prisma, orgId, truckId, vanId } = ctx;
      // The suppressed alert still exists from the first time, so the lookup
      // that finds what to deliver finds it too. Nothing new is written — the
      // channel row is unique — but the mail and the push went out before
      // anything checked, so the repeat buzzed a second time.
      await createRule({ dedupeWindowSec: 300, notifyEmail: true });

      // One mail per recipient carries every alert in the batch, so counting
      // sends proves nothing — what matters is which vehicles are inside.
      const mailed: string[][] = [];
      const realMailer = app.mailer;
      app.mailer = {
        send: async (recipients: Array<{ notifications: Array<{ vehicleId: string }> }>) =>
          void mailed.push(recipients.flatMap((r) => r.notifications.map((n) => n.vehicleId))),
      } as unknown as typeof app.mailer;

      try {
        await raise({ id: 'evt-first', timestamp: new Date('2026-08-26T10:00:00Z') });

        // One batch, two events: the truck repeating inside the window and the
        // van's first. The batch is not wholly suppressed, so delivery runs.
        await new AlertPipeline(app).process([
          {
            id: 'evt-repeat',
            vehicleId: truckId,
            type: 'SPEEDING_END',
            timestamp: new Date('2026-08-26T10:01:00Z'),
            ...DEPOT_POSITION,
            data: {},
          },
          {
            id: 'evt-van',
            vehicleId: vanId,
            type: 'SPEEDING_END',
            timestamp: new Date('2026-08-26T10:01:00Z'),
            ...DEPOT_POSITION,
            data: {},
          },
        ]);
      } finally {
        app.mailer = realMailer;
      }

      expect(await prisma.alert.count({ where: { organizationId: orgId } })).toBe(2);
      expect(mailed[0]).toEqual([truckId]);
      // The van only. Finding the truck here means its suppressed repeat was
      // mailed a second time.
      expect(mailed[1]).toEqual([vanId]);
    });

    it('keeps two vehicles apart inside one window', async () => {
      await createRule();

      await raise({ vehicleId: ctx.truckId });
      await raise({ id: 'evt-van', vehicleId: ctx.vanId });

      expect(await ctx.prisma.alert.count({ where: { organizationId: ctx.orgId } })).toBe(2);
    });

    it('honours a group scope against the real tree', async () => {
      await createRule({ groupIds: [ctx.northGroupId] });

      await raise({ vehicleId: ctx.truckId });
      await raise({ id: 'evt-van', vehicleId: ctx.vanId });

      const alerts = await ctx.prisma.alert.findMany({ where: { organizationId: ctx.orgId } });
      expect(alerts.map((a) => a.vehicleId)).toEqual([ctx.truckId]);
    });

    it('honours a geofence scope', async () => {
      await createRule({ geofenceIds: [ctx.depotId] });

      await raise({ ...DEPOT_POSITION });
      await raise({ id: 'evt-away', ...FAR_AWAY, timestamp: new Date('2026-08-26T11:00:00Z') });

      expect(await ctx.prisma.alert.count({ where: { organizationId: ctx.orgId } })).toBe(1);
    });
  });
});
