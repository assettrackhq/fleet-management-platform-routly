import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog } from '../../../lib/logger/audit.js';
import { canAccessVehicle } from '../../../lib/rbac/index.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { deactivateVehicle, findVehicle } from '../../../services/vehicles/store.js';
import { notFound } from '../../../utils/httpErrors.js';
import { invalidateFleetListCache } from '../cache.js';
import { vehicleIdParam } from '../schemas.js';
import { buildAuditActor } from './audit.js';

export function registerDeleteVehicleRoute(fastify: FastifyInstance) {
  fastify.delete(
    '/v1/vehicles/:id',
    {
      schema: {
        operationId: 'deleteVehicle',
        summary: 'Deactivate a vehicle',
        description:
          'Soft delete: sets isActive to false and keeps all history. Reactivate with setVehicleStatus. Returns 204 with no body. Requires MANAGER role or above. Audit-logged.',
        tags: ['vehicles'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Vehicle ID (UUID), as returned by listVehicles.' },
          },
          required: ['id'],
        },
        response: { 204: { description: 'Vehicle deactivated' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = vehicleIdParam.parse(request.params);

      const existing = await findVehicle(fastify, id);
      if (!existing || (organizationId && existing.organizationId !== organizationId)) {
        notFound('Vehicle not found');
      }

      // RBAC: grant-restricted USERs may only delete their accessible vehicles.
      if (!(await canAccessVehicle(fastify, request, id))) {
        notFound('Vehicle not found');
      }

      await deactivateVehicle(fastify, id);
      await fastify.cache.delete('device-index:v2');
      await invalidateFleetListCache(fastify);

      auditLog(fastify, {
        action: AuditAction.VEHICLE_DELETED,
        actor: buildAuditActor(request),
        target: { type: 'vehicle', id, name: existing.name },
        result: 'success',
      });

      return reply.code(204).send();
    }
  );
}
