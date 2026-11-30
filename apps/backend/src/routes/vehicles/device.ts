import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { findVehicle, setVehicleActive } from '../../services/vehicles/store.js';
import { notFound } from '../../utils/httpErrors.js';
import { invalidateFleetListCache } from './cache.js';
import { deviceResultResponses } from './responses.js';
import { statusUpdateSchema, vehicleIdParam } from './schemas.js';

/**
 * Vehicle device linking and status routes
 */
async function deviceRoutes(fastify: FastifyInstance) {
  /**
   * PATCH /v1/vehicles/:id/status
   * Activate or deactivate a vehicle
   */
  fastify.patch(
    '/v1/vehicles/:id/status',
    {
      schema: {
        ...requestSchemas({ params: vehicleIdParam, body: statusUpdateSchema }),
        operationId: 'setVehicleStatus',
        summary: 'Activate or deactivate a vehicle',
        description:
          'Sets isActive on the vehicle. Deactivating hides it from active fleet views but keeps its history; activating reverses that. Requires MANAGER role or above. Audit-logged.',
        tags: ['vehicles'],
        response: deviceResultResponses.response,
      },
      config: { responseSchemas: deviceResultResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = vehicleIdParam.parse(request.params);
      const { isActive } = statusUpdateSchema.parse(request.body);

      const vehicle = await findVehicle(fastify, id);

      if (!vehicle || (organizationId && vehicle.organizationId !== organizationId)) {
        notFound('Vehicle not found');
      }

      // RBAC: grant-restricted USERs may only mutate their accessible vehicles.
      if (!(await canAccessVehicle(fastify, request, id))) {
        notFound('Vehicle not found');
      }

      const updatedVehicle = await setVehicleActive(fastify, id, isActive);

      await fastify.cache.delete('device-index:v2');
      await invalidateFleetListCache(fastify);

      auditLog(fastify, {
        action: AuditAction.VEHICLE_UPDATED,
        actor: buildAuditActor(request),
        target: { type: 'vehicle', id, name: updatedVehicle.name },
        changes: { before: { isActive: vehicle.archivedAt === null }, after: { isActive } },
        result: 'success',
      });

      return reply.send({
        message: isActive ? 'Vehicle activated' : 'Vehicle deactivated',
        vehicle: { ...updatedVehicle, isActive },
      });
    }
  );
}

export default deviceRoutes;
