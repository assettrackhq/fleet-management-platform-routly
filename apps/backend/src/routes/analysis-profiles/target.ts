import type { FastifyInstance } from 'fastify';
import { findGroupOwner, findVehicleOwner } from '../../services/analysis-config/store.js';
import { badRequest, notFound } from '../../utils/httpErrors.js';

/**
 * The single key this scope writes to, checked to belong to the caller.
 *
 * The tenant supplies the organisation; the group and vehicle are verified
 * against it. Trusting an id from the body would let a caller configure a fleet
 * they cannot otherwise see.
 */
export async function resolveTarget(
  fastify: FastifyInstance,
  body: { scope: string; groupId?: string; vehicleId?: string },
  organizationId: string | undefined
) {
  if (body.scope === 'ORGANIZATION') {
    if (!organizationId) badRequest('No organisation in scope');
    return { organizationId, groupId: null, vehicleId: null };
  }

  if (body.scope === 'GROUP') {
    const group = await findGroupOwner(fastify, body.groupId!);
    if (!group || (organizationId && group.organizationId !== organizationId)) {
      notFound('Group not found');
    }
    return { organizationId: null, groupId: body.groupId!, vehicleId: null };
  }

  const vehicle = await findVehicleOwner(fastify, body.vehicleId!);
  if (!vehicle || (organizationId && vehicle.organizationId !== organizationId)) {
    notFound('Vehicle not found');
  }
  return { organizationId: null, groupId: null, vehicleId: body.vehicleId! };
}
