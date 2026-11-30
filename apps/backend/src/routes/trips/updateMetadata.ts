import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor, diffSentFields } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { findTripInOrganization } from '../../services/trips/lookup.js';
import { updateTripMetadata } from '../../services/trips/metadata.js';
import { notFound } from '../../utils/httpErrors.js';
import { tripUpdateResponses } from './responses.js';
import { tripIdParam, updateTripSchema } from './schemas.js';
import { withMoney } from './updateMoney.js';

/**
 * Trip update routes
 */
export async function metadataUpdateRoutes(fastify: FastifyInstance) {
  /**
   * PATCH /v1/trips/:id - Update trip metadata
   */
  fastify.patch(
    '/v1/trips/:id',
    {
      schema: {
        ...requestSchemas({ body: updateTripSchema }),
        ...requestSchemas({ params: tripIdParam }),
        operationId: 'updateTrip',
        summary: 'Update trip metadata',
        description:
          'Updates the editable fields of a trip: type, category, tags, customer, project and mileage rate. Only the fields sent are changed. Notes are pinned separately through POST /v1/records/trip/:id/notes. Responds 404 if the trip is not accessible to the caller.',
        tags: ['trips'],
        params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
        response: tripUpdateResponses.response,
      },
      config: { responseSchemas: tripUpdateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = tripIdParam.parse(request.params);
      const data = updateTripSchema.parse(request.body);

      // Tenant scope: the trip must belong to the caller's org (via its vehicle).
      const existing = await findTripInOrganization(fastify.prisma, id, organizationId);
      if (!existing) {
        notFound('Trip not found');
      }

      // RBAC: grant-restricted USERs may only mutate trips for accessible vehicles.
      if (!(await canAccessVehicle(fastify, request, existing.vehicleId))) {
        notFound('Trip not found');
      }

      const trip = await updateTripMetadata(fastify.prisma, id, data);

      const changes = diffSentFields(
        existing as unknown as Record<string, unknown>,
        data as unknown as Record<string, unknown>
      );
      if (changes) {
        auditLog(fastify, {
          action: AuditAction.TRIP_UPDATED,
          actor: buildAuditActor(request),
          target: { type: 'trip', id, name: trip.Vehicle.name },
          changes,
          result: 'success',
        });
      }

      return reply.send(withMoney(trip));
    }
  );
}
