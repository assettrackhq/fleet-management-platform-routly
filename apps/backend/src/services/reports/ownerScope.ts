import type { PrismaClient } from '@prisma/client';
import {
  getAccessibleGroupIds,
  resolveVehicleScope,
  toVehicleIdFilter,
} from '../../lib/rbac/index.js';
import type { ReportScope } from './request.js';

type RequestedScope = Pick<ReportScope, 'vehicleIds' | 'groupIds'>;

/**
 * The scope a scheduled report runs over: what its config names, cut down to
 * what its owner may see at the time of the run.
 *
 * The interactive routes check the caller's grants on every request
 * (`applyReportRbac`). A schedule runs on a timer, long after the save, with no
 * request — and replaying the stored ids, or none and so the whole
 * organisation, would let a grant-restricted user have the fleet emailed to
 * them. Grants are read at each run, so a revoked one stops counting at the
 * next delivery.
 *
 * `null` when there is nobody left to run it as: the owner was deleted,
 * banned, or now belongs to another organisation.
 */
export async function ownerReportScope(
  prisma: PrismaClient,
  saved: { userId: string; organizationId: string },
  requested: RequestedScope
): Promise<ReportScope | null> {
  const owner = saved.userId
    ? await prisma.user.findUnique({
        where: { id: saved.userId },
        select: { role: true, organizationId: true, banned: true },
      })
    : null;
  if (!owner || owner.banned || owner.organizationId !== saved.organizationId) return null;

  const db = { prisma };
  const subject = { role: owner.role, organizationId: owner.organizationId, userId: saved.userId };
  const vehicleIds = toVehicleIdFilter(await resolveVehicleScope(db, subject));
  const groupIds = vehicleIds === null ? null : await getAccessibleGroupIds(db, subject);
  return intersectReportScope(requested, vehicleIds, groupIds);
}

/**
 * The requested scope within the accessible one, flagged empty exactly where
 * the routes flag it.
 *
 * Where the route answers an out-of-scope id with 403, a schedule has nobody
 * to answer: ids the owner has lost are dropped instead, and a filter left
 * naming nothing becomes an empty report — an empty list reads as "no filter"
 * to the generators, which would open it up to everything.
 */
export function intersectReportScope(
  requested: RequestedScope,
  accessibleVehicleIds: string[] | null,
  accessibleGroupIds: string[] | null
): ReportScope {
  const { vehicleIds, groupIds } = requested;
  if (accessibleVehicleIds === null) return { vehicleIds, groupIds };
  if (accessibleVehicleIds.length === 0) {
    return { vehicleIds, groupIds, restrictedToEmptyScope: true };
  }

  const allowedVehicles = new Set(accessibleVehicleIds);
  const allowedGroups = new Set(accessibleGroupIds ?? []);
  const keptVehicles = vehicleIds?.filter((id) => allowedVehicles.has(id));
  const keptGroups = groupIds?.filter((id) => allowedGroups.has(id));

  const lostAll = (asked?: string[], kept?: string[]) =>
    (asked?.length ?? 0) > 0 && (kept?.length ?? 0) === 0;
  if (lostAll(vehicleIds, keptVehicles) || lostAll(groupIds, keptGroups)) {
    return { vehicleIds: keptVehicles, groupIds: keptGroups, restrictedToEmptyScope: true };
  }

  // Nothing named: the report covers what the owner may see, as on the route.
  const named = (keptVehicles?.length ?? 0) > 0 || (keptGroups?.length ?? 0) > 0;
  return named
    ? { vehicleIds: keptVehicles, groupIds: keptGroups }
    : { vehicleIds: accessibleVehicleIds, groupIds: keptGroups };
}
