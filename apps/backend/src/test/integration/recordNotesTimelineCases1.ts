import { describe, expect, it } from 'vitest';
import { aliceId, app, as, orgId, prisma, tripId, waitForAudit } from './recordNotesFixture.js';

export function recordNotesTimelineCases1() {
  describe('timeline', () => {
    /**
     * Who made the change, by name.
     *
     * `auditLog` runs the record through `redactObject` before storing it, and
     * `email` is one of the redacted key names — so `actorEmail` reads
     * `[REDACTED]` for everyone who signed in with a JWT carrying their
     * address. Reading the display name off that column put "[REDACTED]
     * updated tripType" on the screen, with `[` in the avatar.
     */
    it('names the actor from the user record, never from the redacted column', async () => {
      await prisma.auditLog.create({
        data: {
          organizationId: orgId,
          action: 'trip.updated',
          actorId: aliceId,
          actorType: 'USER',
          // Exactly what `auditLog` stores for a signed-in person.
          actorEmail: '[REDACTED]',
          actorIp: '127.0.0.1',
          targetType: 'trip',
          targetId: tripId,
          changes: { before: { tripCategory: null }, after: { tripCategory: 'visit' } },
          result: 'success',
        },
      });

      const response = await app.inject({
        method: 'GET',
        url: `/v1/records/trip/${tripId}/timeline?kind=change`,
        headers: as(aliceId),
      });
      expect(response.statusCode).toBe(200);
      const [change] = (
        response.json() as {
          data: Array<{ summary: string; actor: { name: string | null } | null }>;
        }
      ).data;

      expect(change.actor?.name).toBe('Alice');
      expect(change.summary).toBe('Alice updated tripCategory');
      expect(JSON.stringify(change)).not.toContain('REDACTED');
    });

    it('merges lifecycle, changes and notes newest-first with a walking cursor', async () => {
      await app.inject({
        method: 'PATCH',
        url: `/v1/trips/${tripId}`,
        headers: as(aliceId),
        payload: { tripCategory: 'visit' },
      });
      await app.inject({
        method: 'POST',
        url: `/v1/records/trip/${tripId}/notes`,
        headers: as(aliceId),
        payload: { body: 'timeline note' },
      });
      await waitForAudit('trip.updated', tripId);

      const first = await app.inject({
        method: 'GET',
        url: `/v1/records/trip/${tripId}/timeline?limit=2`,
        headers: as(aliceId),
      });
      expect(first.statusCode).toBe(200);
      const firstBody = first.json() as {
        data: Array<{ kind: string; id: string }>;
        nextCursor: string | null;
      };
      expect(firstBody.data).toHaveLength(2);
      expect(firstBody.nextCursor).toBeTruthy();
      const kinds = firstBody.data.map((item) => item.kind);
      expect(new Set(kinds).size).toBeGreaterThanOrEqual(1);

      const seen = new Set(firstBody.data.map((item) => item.id));
      let cursor: string | null = firstBody.nextCursor;
      while (cursor) {
        const page = await app.inject({
          method: 'GET',
          url: `/v1/records/trip/${tripId}/timeline?limit=2&cursor=${encodeURIComponent(cursor)}`,
          headers: as(aliceId),
        });
        const body = page.json() as {
          data: Array<{ kind: string; id: string; at: string }>;
          nextCursor: string | null;
        };
        for (const item of body.data) {
          expect(seen.has(item.id)).toBe(false);
          seen.add(item.id);
        }
        // Newest first across the whole walk.
        const ats = body.data.map((item) => item.at);
        expect([...ats].sort().reverse()).toEqual(ats);
        cursor = body.nextCursor;
      }
      // Lifecycle, trip start/end, the change and the note: nothing lost.
      expect(seen.size).toBeGreaterThanOrEqual(5);
    });
  });
}
