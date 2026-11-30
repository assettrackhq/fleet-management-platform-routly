import { describe, expect, it } from 'vitest';
import { aliceId, app, as, orgId, prisma, tripId } from './recordNotesFixture.js';

export function recordNotesTimelineCases2() {
  describe('timeline', () => {
    /**
     * The page boundary when timestamps tie.
     *
     * A cursor that remembered only the instant would skip or repeat whatever
     * shared it, and notes written in one request land in the same
     * millisecond often enough that this is not a thought experiment. Here
     * the tie is forced — four notes and an audit row at one instant — and
     * walked a single item at a time, which puts the boundary inside the tie
     * group four times over.
     */
    it('walks a tie one item at a time without skipping or repeating', async () => {
      const instant = new Date('2026-10-06T07:30:00.000Z');
      await prisma.recordNote.createMany({
        data: ['a', 'b', 'c', 'd'].map((suffix) => ({
          organizationId: orgId,
          targetType: 'TRIP' as const,
          targetId: tripId,
          authorId: aliceId,
          authorName: 'Alice',
          body: `tie ${suffix}`,
          createdAt: instant,
          updatedAt: instant,
        })),
      });
      await prisma.auditLog.create({
        data: {
          organizationId: orgId,
          action: 'trip.updated',
          actorId: aliceId,
          actorType: 'USER',
          actorIp: '127.0.0.1',
          targetType: 'trip',
          targetId: tripId,
          changes: { before: { tripCategory: null }, after: { tripCategory: 'tie' } },
          result: 'success',
          createdAt: instant,
        },
      });

      const all = await app.inject({
        method: 'GET',
        url: `/v1/records/trip/${tripId}/timeline?limit=200`,
        headers: as(aliceId),
      });
      const total = (all.json() as { data: unknown[] }).data.length;
      expect(total).toBeGreaterThanOrEqual(8);

      const seen: string[] = [];
      let cursor: string | undefined;
      for (let page = 0; page <= total + 1; page++) {
        const response = await app.inject({
          method: 'GET',
          url: `/v1/records/trip/${tripId}/timeline?limit=1${
            cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''
          }`,
          headers: as(aliceId),
        });
        const body = response.json() as {
          data: Array<{ id: string }>;
          nextCursor: string | null;
        };
        for (const item of body.data) seen.push(item.id);
        if (!body.nextCursor) break;
        cursor = body.nextCursor;
      }

      expect(seen).toHaveLength(total);
      expect(new Set(seen).size).toBe(total);
    });

    it('filters by kind', async () => {
      await app.inject({
        method: 'POST',
        url: `/v1/records/trip/${tripId}/notes`,
        headers: as(aliceId),
        payload: { body: 'kind filter note' },
      });

      const response = await app.inject({
        method: 'GET',
        url: `/v1/records/trip/${tripId}/timeline?kind=note`,
        headers: as(aliceId),
      });
      expect(response.statusCode).toBe(200);
      const body = response.json() as { data: Array<{ kind: string; noteId?: string }> };
      expect(body.data.length).toBeGreaterThan(0);
      expect(body.data.every((item) => item.kind === 'note' && item.noteId)).toBe(true);
    });
  });
}
