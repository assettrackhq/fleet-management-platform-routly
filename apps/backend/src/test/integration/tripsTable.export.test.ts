import { expect, it } from 'vitest';
import { tripRows } from '../tripRows.js';
import { describeIntegration, useTripsTableFixture, WINDOW } from './tripsTable.fixtures.js';

/** The trips table's note counts and exports, scoped to the caller. */
describeIntegration('Trips list notes and export', () => {
  const ctx = useTripsTableFixture('export');
  const { get, headers, scopedHeaders } = ctx;

  it('counts notes on the rows', async () => {
    const trip = await tripRows(ctx.prisma).findFirstOrThrow({
      where: { vehicleId: ctx.truckAId },
    });
    await ctx.prisma.recordNote.deleteMany({ where: { targetType: 'TRIP', targetId: trip.id } });
    await ctx.prisma.recordNote.create({
      data: {
        organizationId: ctx.orgId,
        targetType: 'TRIP',
        targetId: trip.id,
        authorId: 'test',
        authorName: 'Test',
        body: 'hello',
      },
    });

    const body = await get('/v1/trips?sort=startTime&dir=desc&limit=10');
    const counts = new Map(body.data.map((row) => [row.vehicleId, row.notesCount]));
    expect(counts.get(ctx.truckAId)).toBe(1);
    expect(counts.get(ctx.vanId)).toBe(0);
  });

  it('exports through the same filters', async () => {
    const csv = await ctx.app.inject({
      method: 'GET',
      url: `/v1/trips/export?from=2026-10-01T00:00:00Z&to=2026-10-08T00:00:00Z&groupId=${ctx.depotId}&format=csv`,
      headers: headers(),
    });
    expect(csv.statusCode).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.body).toContain('Truck A');
    expect(csv.body).not.toContain('Truck B');
  });

  it('counts only notes of the caller organisation', async () => {
    const tripId = ctx.tripOf.get(ctx.truckBId) as string;
    await ctx.prisma.recordNote.deleteMany({ where: { targetType: 'TRIP', targetId: tripId } });
    await ctx.prisma.recordNote.createMany({
      data: [ctx.orgId, ctx.otherOrgId].map((organizationId) => ({
        organizationId,
        targetType: 'TRIP' as const,
        targetId: tripId,
        authorId: 'test',
        authorName: 'Test',
        body: 'hello',
      })),
    });

    const body = await get('/v1/trips?limit=10');
    const counts = new Map(body.data.map((row) => [row.vehicleId, row.notesCount]));
    expect(counts.get(ctx.truckBId)).toBe(1);
  });

  it('exports exactly a selection, and only the rows the caller may see', async () => {
    const selection = [ctx.tripOf.get(ctx.truckAId), ctx.tripOf.get(ctx.truckBId)].join(',');

    const all = await ctx.app.inject({
      method: 'GET',
      url: `/v1/trips/export?${WINDOW}&tripIds=${selection}`,
      headers: headers(),
    });
    expect(all.statusCode).toBe(200);
    expect(all.body).toContain('Truck A');
    expect(all.body).toContain('Truck B');
    expect(all.body).not.toContain('Van');

    // The selection names rows; it does not unlock them.
    const scoped = await ctx.app.inject({
      method: 'GET',
      url: `/v1/trips/export?${WINDOW}&tripIds=${selection}`,
      headers: scopedHeaders(),
    });
    expect(scoped.statusCode).toBe(200);
    expect(scoped.body).toContain('Truck B');
    expect(scoped.body).not.toContain('Truck A');
  });

  it('refuses an unknown trip type instead of failing', async () => {
    for (const url of [
      '/v1/trips?tripTypes=BUSINESS,garbage',
      `/v1/trips/export?${WINDOW}&tripTypes=BUSINESS,garbage`,
      `/v1/trips/summary?${WINDOW}&tripTypes=garbage`,
    ]) {
      const response = await ctx.app.inject({ method: 'GET', url, headers: headers() });
      expect(response.statusCode, url).toBe(400);
    }
  });

  it('refuses a selection past the cap', async () => {
    const tooMany = Array.from(
      { length: 1001 },
      (_, index) => `01900000-0000-7000-8000-${String(index).padStart(12, '0')}`
    );
    const response = await ctx.app.inject({
      method: 'GET',
      url: `/v1/trips/export?${WINDOW}&tripIds=${tooMany.join(',')}`,
      headers: headers(),
    });
    expect(response.statusCode).toBe(400);
  });
});
