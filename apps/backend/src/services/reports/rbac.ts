import type { FastifyInstance, FastifyRequest } from 'fastify';
import {
  getAccessibleGroupIds,
  resolveVehicleScope,
  toVehicleIdFilter,
} from '../../lib/rbac/index.js';
import { forbidden } from '../../utils/httpErrors.js';

/**
 * RBAC: enforce that a grant-restricted USER cannot request a report over
 * vehicles/groups outside their accessible set.
 *
 * Three cases, mirrored end-to-end into the report generators:
 * - Unrestricted callers (admin/manager/no-grant USER): `resolveVehicleScope`
 *   returns `null` → the requested ids are returned unchanged (no extra filter).
 * - Restricted callers with a NON-EMPTY accessible set: any requested
 *   vehicleId/groupId outside their set → 403. If they requested none, the
 *   report is scoped to their accessible vehicle set.
 * - Restricted callers with an EMPTY accessible set (a grant that resolved to
 *   no vehicles, e.g. an empty/deleted group): the report MUST be empty. We
 *   flag this via `restrictedToEmptyScope` so the generators short-circuit
 *   instead of running an unfiltered, whole-org query.
 */
export async function applyReportRbac(
  fastify: FastifyInstance,
  request: FastifyRequest,
  requested: { vehicleIds?: string[]; groupIds?: string[] }
): Promise<{ vehicleIds?: string[]; groupIds?: string[]; restrictedToEmptyScope?: boolean }> {
  const accessibleVehicleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
  if (accessibleVehicleIds === null) return requested;

  // Restricted caller with zero accessible vehicles → empty report. Any
  // explicit vehicle/group request is necessarily outside their (empty) scope.
  if (accessibleVehicleIds.length === 0) {
    if (requested.vehicleIds && requested.vehicleIds.length > 0) {
      forbidden('Requested vehicles are outside your access scope');
    }
    const accessibleGroupIdsEmpty = await getAccessibleGroupIds(fastify, request);
    const allowedGroupsEmpty = new Set(accessibleGroupIdsEmpty ?? []);
    if (requested.groupIds?.some((id) => !allowedGroupsEmpty.has(id))) {
      forbidden('Requested groups are outside your access scope');
    }
    return { ...requested, restrictedToEmptyScope: true };
  }

  const allowedVehicles = new Set(accessibleVehicleIds);
  if (requested.vehicleIds?.some((id) => !allowedVehicles.has(id))) {
    forbidden('Requested vehicles are outside your access scope');
  }

  const accessibleGroupIds = await getAccessibleGroupIds(fastify, request);
  const allowedGroups = new Set(accessibleGroupIds ?? []);
  if (requested.groupIds?.some((id) => !allowedGroups.has(id))) {
    forbidden('Requested groups are outside your access scope');
  }

  // No explicit scope requested → constrain the report to the accessible set.
  const hasExplicitScope =
    (requested.vehicleIds && requested.vehicleIds.length > 0) ||
    (requested.groupIds && requested.groupIds.length > 0);

  if (!hasExplicitScope) {
    return { ...requested, vehicleIds: accessibleVehicleIds };
  }
  return requested;
}
