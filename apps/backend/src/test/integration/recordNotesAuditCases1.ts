import { describe, expect, it } from 'vitest';
import { tripRows } from '../tripRows.js';
import {
  activityId,
  aliceId,
  app,
  as,
  driverId,
  prisma,
  tripId,
  vehicleId,
  waitForAudit,
} from './recordNotesFixture.js';

export function recordNotesAuditCases1() {
  describe('audit', () => {
    it('writes the changed trip fields, and nothing else', async () => {
      const response = await app.inject({
        method: 'PATCH',
        url: `/v1/trips/${tripId}`,
        headers: as(aliceId),
        payload: { tripType: 'BUSINESS', tripCategory: 'visit' },
      });
      expect(response.statusCode).toBe(200);

      const row = await waitForAudit('trip.updated', tripId);
      expect(row).toMatchObject({ actorId: aliceId, targetType: 'trip' });
      // `before` carries a key for every field that changed, including the
      // ones that held nothing: "it was empty" is the half of the before/after
      // the timeline renders on the left.
      expect(row?.changes).toEqual({
        before: { tripType: 'UNCLASSIFIED', tripCategory: null },
        after: { tripType: 'BUSINESS', tripCategory: 'visit' },
      });
    });

    it('audits the driver override with the driver change', async () => {
      const response = await app.inject({
        method: 'PATCH',
        url: `/v1/trips/${tripId}/driver`,
        headers: as(aliceId),
        payload: { driverId },
      });
      expect(response.statusCode).toBe(200);

      const row = await waitForAudit('trip.driver.overridden', tripId);
      expect(row?.changes).toEqual({
        before: { driverId: null },
        after: { driverId },
      });
    });

    it('audits every trip a bulk classify touches', async () => {
      const other = await tripRows(prisma).create({
        data: {
          organizationId: as(aliceId)['x-test-org-id'],
          vehicleId,
          startTime: new Date('2026-10-06T09:00:00Z'),
          endTime: new Date('2026-10-06T10:00:00Z'),
          distance: 5,
          duration: 300,
          maxSpeed: 40,
          avgSpeed: 30,
          tripType: 'PERSONAL',
        },
      });

      const response = await app.inject({
        method: 'POST',
        url: '/v1/trips/bulk-classify',
        headers: as(aliceId),
        payload: { tripIds: [tripId, other.id], tripType: 'PERSONAL' },
      });
      expect(response.statusCode).toBe(200);

      // Only the trip that actually changed type gets a row.
      const changed = await waitForAudit('trip.bulk-classified', tripId);
      expect(changed?.changes).toEqual({
        before: { tripType: 'UNCLASSIFIED' },
        after: { tripType: 'PERSONAL' },
      });
      const untouched = await prisma.auditLog.findFirst({
        where: { action: 'trip.bulk-classified', targetId: other.id },
      });
      expect(untouched).toBeNull();

      await tripRows(prisma).delete({ where: { id: other.id } });
    });

    it('audits activity annotations', async () => {
      const response = await app.inject({
        method: 'PATCH',
        url: `/v1/activities/${activityId}`,
        headers: as(aliceId),
        payload: { category: 'work', comment: 'client visit' },
      });
      expect(response.statusCode).toBe(200);

      const row = await waitForAudit('activity.updated', activityId);
      expect(row?.changes).toEqual({
        before: { category: null, comment: null },
        after: { category: 'work', comment: 'client visit' },
      });
    });
  });
}
