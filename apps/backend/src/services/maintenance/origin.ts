import type { MaintenancePlan, Prisma } from '@prisma/client';

/**
 * The plan's origin is its journal.
 *
 * Derived, never stored independently: creating, editing or deleting a record
 * recomputes it in the same transaction, so the origin cannot drift from the
 * journal the way a separately-maintained field would.
 *
 * Per axis, not per row. A tyre change logged without an odometer reading is
 * still the latest service for the calendar, but it says nothing about where
 * the distance interval starts — taking its null would throw away the reading
 * the service before it carried. So the calendar takes the latest record, and
 * each counter the latest record that has a number for it. An axis no record
 * speaks to falls back to the creation snapshot (`origin*`), which is how
 * deleting the last record returns the plan to where it was made instead of
 * to nothing.
 */

type Origin = Pick<MaintenancePlan, 'lastServiceAt' | 'lastServiceMeters' | 'lastServiceSeconds'>;

/** Newest first; two services on one timestamp resolve to the later entry. */
const LATEST: Prisma.MaintenanceRecordOrderByWithRelationInput[] = [
  { performedAt: 'desc' },
  { createdAt: 'desc' },
];

async function journalOrigin(tx: Prisma.TransactionClient, plan: MaintenancePlan): Promise<Origin> {
  const at = await tx.maintenanceRecord.findFirst({
    where: { planId: plan.id },
    orderBy: LATEST,
    select: { performedAt: true },
  });
  const meters = await tx.maintenanceRecord.findFirst({
    where: { planId: plan.id, odometerMeters: { not: null } },
    orderBy: LATEST,
    select: { odometerMeters: true },
  });
  const seconds = await tx.maintenanceRecord.findFirst({
    where: { planId: plan.id, engineSeconds: { not: null } },
    orderBy: LATEST,
    select: { engineSeconds: true },
  });
  return {
    lastServiceAt: at?.performedAt ?? plan.originAt,
    lastServiceMeters: meters?.odometerMeters ?? plan.originMeters,
    lastServiceSeconds: seconds?.engineSeconds ?? plan.originSeconds,
  };
}

function sameOrigin(a: Origin, b: Origin): boolean {
  return (
    (a.lastServiceAt?.getTime() ?? null) === (b.lastServiceAt?.getTime() ?? null) &&
    a.lastServiceMeters === b.lastServiceMeters &&
    a.lastServiceSeconds === b.lastServiceSeconds
  );
}

/**
 * Takes the plan's row lock for the rest of the transaction. Anything that
 * reads the journal to decide about the origin goes through here first.
 */
export async function lockPlan(tx: Prisma.TransactionClient, planId: string): Promise<void> {
  await tx.$queryRaw`SELECT "id" FROM "maintenance_plan" WHERE "id" = ${planId}::uuid FOR UPDATE`;
}

/**
 * Recomputes one plan's origin from its journal; answers the plan as it now
 * stands, or null when the plan is gone.
 *
 * The plan row is locked first (`FOR UPDATE`). Two writes to the same plan's
 * journal racing each other would otherwise each read the records as they
 * were before the other committed, and the later commit would write an origin
 * that ignores the earlier record. Behind the lock, the second transaction's
 * reads see the first one's record.
 *
 * An origin that actually moved also clears the reminder marker, as a
 * completion always did. The alert key follows `lastServiceAt` only, so a
 * distance origin pulled back by a deleted record would otherwise stay
 * suppressed by a warning about an interval that no longer exists.
 */
export async function recomputePlanOrigin(
  tx: Prisma.TransactionClient,
  planId: string
): Promise<MaintenancePlan | null> {
  await lockPlan(tx, planId);
  const plan = await tx.maintenancePlan.findUnique({ where: { id: planId } });
  if (!plan) return null;

  const next = await journalOrigin(tx, plan);
  if (sameOrigin(plan, next)) return plan;

  return tx.maintenancePlan.update({
    where: { id: planId },
    data: { ...next, lastNotifiedAt: null, lastNotifiedStatus: null },
  });
}

/**
 * Several plans in one transaction — a relinked record moves two, a bulk
 * delete any number. Locked in id order, so two transactions touching the same
 * pair cannot each hold one lock while waiting for the other.
 */
export async function recomputePlanOrigins(
  tx: Prisma.TransactionClient,
  planIds: Iterable<string | null | undefined>
): Promise<void> {
  const ids = [...new Set(planIds)].filter((id): id is string => typeof id === 'string').sort();
  for (const id of ids) await recomputePlanOrigin(tx, id);
}
