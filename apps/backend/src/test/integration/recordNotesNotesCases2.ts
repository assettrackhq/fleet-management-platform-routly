import { describe, expect, it } from 'vitest';
import { aliceId, app, as, tripId } from './recordNotesFixture.js';

export function recordNotesNotesCases2() {
  describe('notes', () => {
    it('soft-deletes, and the list forgets', async () => {
      const created = await app.inject({
        method: 'POST',
        url: `/v1/records/trip/${tripId}/notes`,
        headers: as(aliceId),
        payload: { body: 'to remove' },
      });
      const noteId = created.json().id as string;

      const removed = await app.inject({
        method: 'DELETE',
        url: `/v1/records/trip/${tripId}/notes/${noteId}`,
        headers: as(aliceId),
      });
      expect(removed.statusCode).toBe(204);

      const listed = await app.inject({
        method: 'GET',
        url: `/v1/records/trip/${tripId}/notes`,
        headers: as(aliceId),
      });
      expect(listed.json().data).toEqual([]);
    });

    it('rejects empty and oversized bodies', async () => {
      const empty = await app.inject({
        method: 'POST',
        url: `/v1/records/trip/${tripId}/notes`,
        headers: as(aliceId),
        payload: { body: '   ' },
      });
      expect(empty.statusCode).toBe(400);

      const huge = await app.inject({
        method: 'POST',
        url: `/v1/records/trip/${tripId}/notes`,
        headers: as(aliceId),
        payload: { body: 'x'.repeat(5001) },
      });
      expect(huge.statusCode).toBe(400);
    });
  });
}
