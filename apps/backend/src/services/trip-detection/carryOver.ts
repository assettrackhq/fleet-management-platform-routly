import type { TripMatch } from 'fleet-telematics-analytics';
import { inheritedBySplit, mergeInto } from './mergeTrip.js';
import { createTrip, deleteTrips, updateTrip } from './tripActivity.js';
import { annotated, recordOnTrip, type StoredTrip, type TripFigures, type Tx } from './tripRows.js';

export interface CarryContext {
  vehicleId: string;
  organizationId: string;
  /** Who started the recalculation, named in each trip's history. */
  actorId: string | null;
  /** The driver ingest would give a trip beginning then; see `tripDriversAt`. */
  driverAt: (start: Date) => string | null;
}

const moved = (a: number | null, b: number | null) => a !== b;

/** Detection's figures over a continued row; an address whose point moved is geocoded again. */
function continuation(old: StoredTrip, trip: TripFigures) {
  return {
    ...trip,
    ...(moved(old.startLat, trip.startLat) || moved(old.startLon, trip.startLon)
      ? { startAddress: null }
      : {}),
    ...(moved(old.endLat, trip.endLat) || moved(old.endLon, trip.endLon)
      ? { endAddress: null }
      : {}),
  };
}

/**
 * Write a recalculation's trips over the stored ones as `matchTrips` lined
 * them up (#115). A continued trip keeps its row and id, so its notes,
 * expenses, classification, driver and history stay attached; a merged one
 * moves all of that onto the trip it was folded into; a split piece takes its
 * source's classification; a stored trip nothing overlaps is deleted only
 * when nobody entered anything on it. Every carry-over the user did not ask
 * for is written into the trip's history. Returns the stored trips kept as
 * they were, whose events must stay too.
 */
export async function carryOver(
  tx: Tx,
  ctx: CarryContext,
  stored: StoredTrip[],
  found: TripFigures[],
  match: TripMatch
): Promise<{ added: number; removed: number; log: string[] }> {
  const audit = { organizationId: ctx.organizationId, actorId: ctx.actorId };
  const byId = new Map(stored.map((trip) => [trip.id, trip]));
  const log: string[] = [];
  let added = 0;
  let removed = 0;

  for (const [foldedId, keptId] of match.merged) {
    await mergeInto(tx, audit, byId.get(keptId)!, byId.get(foldedId)!);
    removed += 1;
    log.push(`merged ${foldedId} into ${keptId}`);
  }
  for (const id of match.orphans) {
    const trip = byId.get(id)!;
    if (!annotated(trip)) {
      await deleteTrips(tx, [id]);
      removed += 1;
      continue;
    }
    log.push(`kept ${id}: no longer detected, but carries entries`);
    await recordOnTrip(
      tx,
      audit,
      id,
      'Trip recalculation no longer finds a trip here; kept because it carries notes, expenses, a driver or a classification.'
    );
  }

  // Continuations first. A new piece is keyed by vehicle and start time, so one
  // created before the stored trip it splits from has moved would find that
  // trip's row, and the split would write nothing.
  const order = [...found.keys()].sort(
    (a, b) => Number(!match.continues.has(a)) - Number(!match.continues.has(b))
  );
  for (const index of order) {
    const figures = found[index];
    const oldId = match.continues.get(index);
    if (oldId) {
      const old = byId.get(oldId)!;
      await updateTrip(tx, oldId, continuation(old, figures));
      const before = { startTime: old.startTime.toISOString(), endTime: old.endTime.toISOString() };
      const after = {
        startTime: figures.startTime.toISOString(),
        endTime: figures.endTime.toISOString(),
      };
      if (before.startTime !== after.startTime || before.endTime !== after.endTime) {
        await recordOnTrip(tx, audit, oldId, 'Trip recalculation moved this trip’s bounds.', {
          before,
          after,
        });
      }
      continue;
    }

    const sourceId = match.splitFrom.get(index);
    const source = sourceId ? byId.get(sourceId) : undefined;
    const existing = await tx.activity.findFirst({
      where: {
        vehicleId: ctx.vehicleId,
        type: 'trip',
        partition: '',
        begin: figures.startTime,
      },
      select: { id: true },
    });
    if (!existing) added += 1;
    const id =
      existing?.id ??
      (await createTrip(tx, {
        organizationId: ctx.organizationId,
        vehicleId: ctx.vehicleId,
        ...figures,
        // A split piece takes its source's driver below; a new trip gets the
        // one ingest would have resolved, not chosen by anyone.
        driverId: ctx.driverAt(figures.startTime),
        ...(source ? inheritedBySplit(source) : {}),
      }));
    if (source) {
      log.push(`split ${id} off ${source.id}`);
      await recordOnTrip(
        tx,
        audit,
        id,
        `Trip recalculation split this trip off trip ${source.id}; it took that trip’s driver and classification, while its notes and expenses stay there.`
      );
      await recordOnTrip(tx, audit, source.id, `Trip recalculation split trip ${id} off this one.`);
    }
  }
  return { added, removed, log };
}
