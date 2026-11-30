import { deleteTrips, type TripPatch, updateTrip } from './tripActivity.js';
import { manualType, recordOnTrip, type StoredTrip, type Tx } from './tripRows.js';

/** One value per trip a person may set; on a merge the kept trip's wins and the other is recorded. */
const SCALARS = [
  'driverId',
  'purpose',
  'customerId',
  'projectId',
  'tripCategory',
  'mileageRate',
] as const;

const span = (trip: StoredTrip) => `${trip.startTime.toISOString()}–${trip.endTime.toISOString()}`;

/**
 * Fold a stored trip into the one whose continuation now covers it (#115):
 * its expenses and record notes move over, every value it had that the kept
 * trip lacks is copied, its tags are joined, and a value the kept trip already
 * holds differently is written into the kept trip's history rather than
 * dropped. Then the folded row goes.
 */
export async function mergeInto(
  tx: Tx,
  audit: { organizationId: string; actorId: string | null },
  kept: StoredTrip,
  folded: StoredTrip
): Promise<void> {
  // Moved before the folded trip goes, or its expenses would go with it.
  await tx.tripExpense.updateMany({
    where: { activityId: folded.id },
    data: { activityId: kept.id },
  });
  // Deleted notes move too, so the timeline of the folded trip keeps its shape.
  await tx.recordNote.updateMany({
    where: { organizationId: audit.organizationId, targetType: 'TRIP', targetId: folded.id },
    data: { targetId: kept.id },
  });

  const data: TripPatch = {};
  const conflicts: Record<string, unknown> = {};
  // A driver a person chose outranks one ingest resolved, as a manual type outranks an automatic one.
  if (folded.driverOverridden && !kept.driverOverridden) {
    data.driverId = folded.driverId;
    data.driverOverridden = true;
    kept.driverId = folded.driverId;
    kept.driverOverridden = true;
  }
  for (const field of SCALARS) {
    const mine = kept[field];
    const theirs = folded[field];
    if (theirs === null) continue;
    if (mine === null) {
      (data as Record<string, unknown>)[field] = theirs;
      kept[field] = theirs as never;
    } else if (String(mine) !== String(theirs)) {
      conflicts[field] = theirs;
    }
  }
  if (manualType(folded)) {
    if (!manualType(kept)) {
      data.tripType = folded.tripType;
      data.autoClassified = false;
      kept.tripType = folded.tripType;
      kept.autoClassified = false;
    } else if (kept.tripType !== folded.tripType) {
      conflicts.tripType = folded.tripType;
    }
  }
  const tags = [...new Set([...kept.tags, ...folded.tags])];
  if (tags.length !== kept.tags.length) {
    data.tags = tags;
    kept.tags = tags;
  }
  if (Object.keys(data).length > 0) {
    await updateTrip(tx, kept.id, data);
  }
  await deleteTrips(tx, [folded.id]);

  const lost = Object.keys(conflicts);
  await recordOnTrip(
    tx,
    audit,
    kept.id,
    `Trip recalculation merged trip ${folded.id} (${span(folded)}) into this one; its record notes and expenses moved here.` +
      (lost.length > 0 ? ` It held different values for ${lost.join(', ')}, kept below.` : ''),
    lost.length > 0
      ? {
          before: Object.fromEntries(lost.map((f) => [`${f} (merged trip)`, conflicts[f]])),
          after: Object.fromEntries(lost.map((f) => [`${f} (merged trip)`, null])),
        }
      : undefined
  );
}

/** What a piece split off a stored trip inherits from it: who drove and how it was classified. */
export function inheritedBySplit(source: StoredTrip) {
  return {
    driverId: source.driverId,
    driverOverridden: source.driverOverridden,
    tripType: source.tripType,
    autoClassified: source.autoClassified,
    tripCategory: source.tripCategory,
    mileageRate: source.mileageRate,
    customerId: source.customerId,
    projectId: source.projectId,
    purpose: source.purpose,
    tags: source.tags,
  };
}
