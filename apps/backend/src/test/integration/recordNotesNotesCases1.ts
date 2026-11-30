import { describe, expect, it } from 'vitest';
import {
  activityId,
  aliceId,
  app,
  as,
  bobId,
  driverId,
  eventId,
  foreignActivityId,
  foreignDriverId,
  foreignEventId,
  foreignMaintenanceId,
  foreignTripId,
  foreignVehicleId,
  maintenanceId,
  tripId,
  vehicleId,
} from './recordNotesFixture.js';

export function recordNotesNotesCases1() {
  describe('notes', () => {
    it('pins and lists a note on a trip', async () => {
      const created = await app.inject({
        method: 'POST',
        url: `/v1/records/trip/${tripId}/notes`,
        headers: as(aliceId),
        payload: { body: 'Customer called, running late' },
      });
      expect(created.statusCode).toBe(201);
      expect(created.json()).toMatchObject({ authorId: aliceId, authorName: 'Alice' });

      const listed = await app.inject({
        method: 'GET',
        url: `/v1/records/trip/${tripId}/notes`,
        headers: as(aliceId),
      });
      expect(listed.statusCode).toBe(200);
      expect(listed.json().data.map((n: { body: string }) => n.body)).toEqual([
        'Customer called, running late',
      ]);
    });

    it('answers 404 for another organisation\u2019s ids', async () => {
      for (const [method, url, payload] of [
        ['GET', `/v1/records/trip/${foreignTripId}/notes`, undefined],
        ['POST', `/v1/records/trip/${foreignTripId}/notes`, { body: 'x' }],
        ['GET', `/v1/records/trip/${foreignTripId}/timeline`, undefined],
      ] as const) {
        const response = await app.inject({ method, url, headers: as(aliceId), payload });
        expect(response.statusCode).toBe(404);
      }
    });

    /**
     * Every `targetType` the enum allows, not only the trip the screen wires.
     *
     * The URL segment is mapped onto a Postgres enum value, and the two
     * hyphenated segments would be upper-cased into values the enum never
     * declares — so `fuel-event` and `maintenance-record` would answer 500 on
     * every note call while `trip` stays green. An own id has to work and a
     * foreign id has to answer 404, for all seven.
     */
    it('serves notes for every record type, and 404s the foreign twin', async () => {
      for (const [type, ownId, foreignId] of [
        ['trip', tripId, foreignTripId],
        ['activity', activityId, foreignActivityId],
        ['event', eventId, foreignEventId],
        ['fuel-event', eventId, foreignEventId],
        ['maintenance-record', maintenanceId, foreignMaintenanceId],
        ['vehicle', vehicleId, foreignVehicleId],
        ['driver', driverId, foreignDriverId],
      ] as const) {
        const created = await app.inject({
          method: 'POST',
          url: `/v1/records/${type}/${ownId}/notes`,
          headers: as(aliceId),
          payload: { body: `note on ${type}` },
        });
        expect(created.statusCode, `POST ${type}`).toBe(201);

        const listed = await app.inject({
          method: 'GET',
          url: `/v1/records/${type}/${ownId}/notes`,
          headers: as(aliceId),
        });
        expect(listed.statusCode, `GET ${type}`).toBe(200);
        expect(
          listed.json().data.map((n: { body: string }) => n.body),
          `GET ${type}`
        ).toContain(`note on ${type}`);

        const timeline = await app.inject({
          method: 'GET',
          url: `/v1/records/${type}/${ownId}/timeline`,
          headers: as(aliceId),
        });
        expect(timeline.statusCode, `timeline ${type}`).toBe(200);

        for (const [method, payload] of [
          ['GET', undefined],
          ['POST', { body: 'x' }],
        ] as const) {
          const foreign = await app.inject({
            method,
            url: `/v1/records/${type}/${foreignId}/notes`,
            headers: as(aliceId),
            payload,
          });
          expect(foreign.statusCode, `${method} foreign ${type}`).toBe(404);
        }
      }
    });

    it('lets the author edit, refuses a stranger, lets an admin', async () => {
      const created = await app.inject({
        method: 'POST',
        url: `/v1/records/trip/${tripId}/notes`,
        headers: as(aliceId),
        payload: { body: 'first draft' },
      });
      const noteId = created.json().id as string;

      const stranger = await app.inject({
        method: 'PATCH',
        url: `/v1/records/trip/${tripId}/notes/${noteId}`,
        headers: as(bobId, 'USER'),
        payload: { body: 'rewritten by bob' },
      });
      expect(stranger.statusCode).toBe(403);

      const own = await app.inject({
        method: 'PATCH',
        url: `/v1/records/trip/${tripId}/notes/${noteId}`,
        headers: as(aliceId),
        payload: { body: 'second draft' },
      });
      expect(own.statusCode).toBe(200);
      expect(own.json().body).toBe('second draft');
    });

    /**
     * The admin half of author-or-admin, which the case above names but never
     * reaches: it only shows a stranger refused and the author allowed, so
     * `isAdminOrAbove` — a new function, and not the same test `requireAdmin`
     * applies — ran on no note it did not own.
     */
    it('lets an admin moderate someone else’s note', async () => {
      const created = await app.inject({
        method: 'POST',
        url: `/v1/records/trip/${tripId}/notes`,
        headers: as(bobId, 'USER'),
        payload: { body: 'written by bob' },
      });
      expect(created.statusCode).toBe(201);
      const noteId = created.json().id as string;

      const edited = await app.inject({
        method: 'PATCH',
        url: `/v1/records/trip/${tripId}/notes/${noteId}`,
        headers: as(aliceId, 'ADMIN'),
        payload: { body: 'moderated by alice' },
      });
      expect(edited.statusCode).toBe(200);
      expect(edited.json().body).toBe('moderated by alice');
      // The author stays Bob: moderating is not authoring.
      expect(edited.json().authorId).toBe(bobId);

      const removed = await app.inject({
        method: 'DELETE',
        url: `/v1/records/trip/${tripId}/notes/${noteId}`,
        headers: as(aliceId, 'ADMIN'),
      });
      expect(removed.statusCode).toBe(204);
    });
  });
}
