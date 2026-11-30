import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../../lib/logger/audit.js';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { claimReportingDevice } from '../../../services/fleetHealth/claim.js';
import { badRequest } from '../../../utils/httpErrors.js';
import { fleetHealthClaimResponses } from './responses.js';
import { claimSchema } from './schemas.js';

export function registerClaimRoute(fastify: FastifyInstance) {
  const { requireManager } = fastify;
  /**
   * Register a reporting device as a vehicle, from the row that shows it.
   *
   * The alternative is copying an IMEI into the vehicle form, and the reason
   * 59 devices went unregistered for months is that nothing ever told anyone
   * they existed. Details default to the placeholders in `fleetPlaceholders`,
   * derived from the IMEI, so the fleet reads like a fleet until the real
   * registration data replaces them.
   */
  fastify.post(
    '/v1/admin/fleet-health/claim',
    {
      preHandler: [requireManager],
      schema: {
        ...requestSchemas({ body: claimSchema }),
        operationId: 'claimFleetHealthDevice',
        summary: 'Create a vehicle for a device',
        description:
          'Registers a reporting device as a vehicle in the caller organization, filling name and plate with placeholders unless given; 409 if the ident is already claimed. Audited. Requires MANAGER role or higher.',
        tags: ['admin', 'health'],
        response: fleetHealthClaimResponses.response,
      },
      config: { responseSchemas: fleetHealthClaimResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const body = claimSchema.parse(request.body);
      const organizationId = request.organizationId;
      if (!organizationId) {
        badRequest('No organization on the request');
      }

      const vehicle = await claimReportingDevice(fastify.prisma, organizationId, body);
      await fastify.cache.delete('device-index:v2');

      auditLog(fastify, {
        action: AuditAction.VEHICLE_CREATED,
        actor: buildAuditActor(request),
        target: { type: 'vehicle', id: vehicle.id, name: vehicle.name },
        changes: { after: { ident: body.ident, plateNumber: vehicle.plateNumber } },
        reason: 'claimed from fleet health',
        result: 'success',
      });

      return reply.status(201).send(vehicle);
    }
  );
}
