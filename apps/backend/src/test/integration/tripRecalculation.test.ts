import { describe, expect, it } from 'vitest';
import { tripRows } from '../tripRows.js';
import { annotate } from './tripRecalculation.fixtures.js';
import {
  expensesOn,
  MIN,
  notesOn,
  recalc,
  recalculate,
  tripEnds,
  tripRecalculationFixture,
} from './tripRecalculation.harness.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
// The replay reads stored telemetry, so the store has to be a real one, not the mock.
process.env.CLICKHOUSE_MOCK = 'false';
process.env.TELEMETRY_BACKEND = 'postgres';
const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Trip recalculation keeps user entries', () => {
  tripRecalculationFixture();

  it('cuts two trips at a five-minute stop, each with an eco score', async () => {
    const { prisma, vehicleId } = recalc;
    const trips = await recalculate(5 * MIN);
    expect(trips).toHaveLength(2);
    const ends = await tripEnds();
    expect(ends).toHaveLength(2);
    for (const end of ends) expect(end.ecoScore).toEqual(expect.any(Number));
    // A trip is an activity: no event rows stand for it.
    expect(await prisma.event.count({ where: { vehicleId, type: 'TRIP_END' } })).toBe(0);
  });

  it('changes nothing when nothing changed: same rows, same entries, same eco score', async () => {
    const { prisma, orgId, userId, vehicleId } = recalc;
    const [first] = await tripRows(prisma).findMany({
      where: { vehicleId },
      orderBy: { startTime: 'asc' },
    });
    await annotate(prisma, { orgId, userId }, first.id, 'first drive');
    const scoresBefore = await tripEnds();

    const trips = await recalculate(5 * MIN);
    expect(trips).toHaveLength(2);
    expect(trips[0].id).toBe(first.id);
    expect(trips[0]).toMatchObject({
      tripType: 'BUSINESS',
      autoClassified: false,
    });
    expect(await notesOn(first.id)).toHaveLength(1);
    expect(await expensesOn(first.id)).toHaveLength(1);
    expect(await tripEnds()).toEqual(scoresBefore);
  });

  it('merges into the longer drive and carries the shorter one’s entries onto it', async () => {
    const { prisma, orgId, userId, vehicleId } = recalc;
    const [first, second] = await tripRows(prisma).findMany({
      where: { vehicleId },
      orderBy: { startTime: 'asc' },
    });
    await prisma.recordNote.create({
      data: {
        organizationId: orgId,
        targetType: 'TRIP',
        targetId: second.id,
        authorId: userId,
        authorName: 'Ann',
        body: 'second drive',
      },
    });

    const trips = await recalculate(10 * MIN);
    expect(trips).toHaveLength(1);
    const [merged] = trips;
    expect(merged.id).toBe(second.id);
    expect(merged.startTime.getTime()).toBeLessThanOrEqual(first.startTime.getTime() + MIN);
    expect(merged).toMatchObject({
      tripType: 'BUSINESS',
      autoClassified: false,
    });
    expect(Number(merged.mileageRate)).toBe(0.5);
    expect((await notesOn(merged.id)).map((n) => n.body).sort()).toEqual([
      'first drive',
      'second drive',
    ]);
    expect(await expensesOn(merged.id)).toHaveLength(1);
    expect(await tripRows(prisma).findUnique({ where: { id: first.id } })).toBeNull();

    const [end] = await tripEnds();
    expect(end.ecoScore).toEqual(expect.any(Number));
    const history = await prisma.auditLog.findMany({
      where: { targetId: merged.id, action: 'trip.recalculated' },
    });
    expect(history.some((h) => h.reason?.includes(first.id))).toBe(true);
  });

  it('splits again: the entries stay on the larger piece, the other piece is classified alike', async () => {
    const { prisma, vehicleId } = recalc;
    const [before] = await tripRows(prisma).findMany({ where: { vehicleId } });
    const trips = await recalculate(5 * MIN);
    expect(trips).toHaveLength(2);
    const kept = trips.find((t) => t.id === before.id);
    const piece = trips.find((t) => t.id !== before.id);
    expect(kept).toBeDefined();
    expect(piece).toMatchObject({ tripType: 'BUSINESS', autoClassified: false });
    expect(Number(piece?.mileageRate)).toBe(0.5);
    expect(await notesOn(before.id)).toHaveLength(2);
    expect(await expensesOn(before.id)).toHaveLength(1);
    expect(await notesOn(piece!.id)).toHaveLength(0);
    for (const end of await tripEnds()) expect(end.ecoScore).toEqual(expect.any(Number));
    const history = await prisma.auditLog.findMany({
      where: { targetId: piece!.id, action: 'trip.recalculated' },
    });
    expect(history.some((h) => h.reason?.includes(before.id))).toBe(true);
  });
});
