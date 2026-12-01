import type { PrismaClient } from '@prisma/client';
import { matchTrips, overlapMs } from 'fleet-telematics-analytics';
import type { Event } from '../../types/index.js';
import type { ChunkWindow } from '../recalculation/types.js';
import { flattenTrip, TRIP_WHERE } from '../trips/tripShape.js';
import { carryOver } from './carryOver.js';
import { tripDriversAt } from './tripDrivers.js';
import { STORED_TRIP_INCLUDE, type StoredTrip, tripOf } from './tripRows.js';

export interface ReplaceContext {
  vehicleId: string;
  organizationId: string;
  actorId: string | null;
}

async function storedTrips(
  prisma: PrismaClient,
  vehicleId: string,
  from: Date,
  to: Date
): Promise<StoredTrip[]> {
  const rows = (
    await prisma.activity.findMany({
      where: { ...TRIP_WHERE, vehicleId, begin: { lt: to }, end: { gte: from } },
      include: STORED_TRIP_INCLUDE,
      orderBy: { begin: 'asc' },
    })
  ).map(flattenTrip);
  const notes = await prisma.recordNote.groupBy({
    by: ['targetId'],
    where: { targetType: 'TRIP', targetId: { in: rows.map((r) => r.id) }, deletedAt: null },
    _count: { _all: true },
  });
  const counts = new Map(notes.map((n) => [n.targetId, n._count._all]));
  return rows.map((row) => ({ ...row, recordNotes: counts.get(row.id) ?? 0 }));
}

/**
 * Replace a unit's trips over a whole recalculated period (#115), in one
 * transaction, without losing anything a person entered.
 *
 * The period is matched as one, not chunk by chunk, so a trip that crosses a
 * chunk boundary is still one trip to match. Stored trips that end inside the
 * period are recalculated; one that only reaches into it — under way at its
 * start or still running at its end — is outside what the replay saw, so it
 * stays as it is, and a found trip overlapping it is not written. See
 * `carryOver` for how stored trips and found ones are reconciled. A trip's eco
 * score is computed over the trip as now cut and written with it.
 *
 * `blind` are the chunks that read no telemetry. Having read nothing there,
 * the replay cannot say a stored trip is gone: a trip that reaches into one is
 * kept as it is, like a trip outside the period.
 */
export async function replaceTrips(
  prisma: PrismaClient,
  ctx: ReplaceContext,
  from: Date,
  to: Date,
  events: Event[],
  blind: ChunkWindow[]
): Promise<{ removed: number; added: number; log: string[] }> {
  const ends = events.filter((e) => e.type === 'TRIP_END' && e.timestamp < to);
  const candidates = ends.map((end) => ({ end, trip: tripOf(end) }));
  const earliest = candidates.reduce(
    (min, c) => (c.trip.startTime < min ? c.trip.startTime : min),
    from
  );
  const all = await storedTrips(prisma, ctx.vehicleId, earliest, to);
  const unread = (t: StoredTrip) => blind.some((b) => t.startTime < b.to && t.endTime >= b.from);
  const inPeriod = (t: StoredTrip) => t.endTime >= from && t.endTime < to && !unread(t);
  const outside = all.filter((t) => !inPeriod(t));
  const stored = all.filter(inPeriod);

  const log: string[] = [];
  const found = candidates.filter(({ trip }) => {
    const clash = outside.find((o) => overlapMs(o, trip) > 0);
    if (clash)
      log.push(
        `skipped a trip at ${trip.startTime.toISOString()}: ${clash.id} is outside the period`
      );
    return !clash;
  });
  const match = matchTrips(
    stored,
    found.map((f) => f.trip)
  );
  const driverAt = await tripDriversAt(
    prisma,
    ctx.vehicleId,
    found.map((f) => f.trip.startTime)
  );

  return prisma.$transaction(async (tx) => {
    const carried = await carryOver(
      tx,
      { ...ctx, driverAt },
      stored,
      found.map((f) => f.trip),
      match
    );
    return carried;
  });
}
