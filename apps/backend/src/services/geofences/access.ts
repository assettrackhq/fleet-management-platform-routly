import type { Prisma } from '@prisma/client';
import {
  type AccessDb,
  type AccessSubject,
  getAccessibleGroupIds,
  resolveVehicleScope,
  toVehicleIdFilter,
} from '../../lib/rbac/index.js';

/**
 * What a grant-restricted USER sees of the organisation's geofences: the
 * org-wide ones always, plus those scoped to a group they can access or
 * attached to a vehicle they can access. `null` is no restriction.
 */
export async function geofenceVisibility(
  db: AccessDb,
  subject: AccessSubject
): Promise<Prisma.GeofenceWhereInput | null> {
  const accessibleVehicleIds = toVehicleIdFilter(await resolveVehicleScope(db, subject));
  if (accessibleVehicleIds === null) return null;

  const accessibleGroupIds = await getAccessibleGroupIds(db, subject);
  return {
    OR: [
      { applyToAll: true },
      ...(accessibleGroupIds && accessibleGroupIds.length > 0
        ? [{ groupId: { in: accessibleGroupIds } }]
        : []),
      ...(accessibleVehicleIds.length > 0
        ? [{ vehicleLinks: { some: { vehicleId: { in: accessibleVehicleIds } } } }]
        : []),
    ],
  };
}

/**
 * RBAC: whether the caller may access a specific geofence.
 *
 * Unrestricted roles and no-grant USERs always pass (`resolveVehicleScope`
 * says `all`). For grant-restricted USERs the geofence is accessible when it
 * is org-wide (applyToAll), scoped to an accessible group, or attached to an
 * accessible vehicle. The geofence is assumed to already be org-checked.
 */
export async function canAccessGeofence(
  db: AccessDb,
  subject: AccessSubject,
  geofence: { id: string; applyToAll: boolean; groupId: string | null }
): Promise<boolean> {
  const visibility = await geofenceVisibility(db, subject);
  if (visibility === null || geofence.applyToAll) return true;

  const visible = await db.prisma.geofence.count({
    where: { id: geofence.id, AND: [visibility] },
  });
  return visible > 0;
}
