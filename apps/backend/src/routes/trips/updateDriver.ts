import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import {
  findDriverContact,
  findDriverInOrganization,
  overrideTripDriver,
} from '../../services/trips/driver.js';
import { findTripInOrganization } from '../../services/trips/lookup.js';
import { notFound } from '../../utils/httpErrors.js';
import { tripDriverOverrideResponses } from './responses.js';
import { overrideTripDriverSchema, tripIdParam } from './schemas.js';
import { withMoney } from './updateMoney.js';

export async function driverUpdateRoutes(fastify: FastifyInstance) {
  /**
   * PATCH /v1/trips/:id/driver - Override trip driver
   */
  fastify.patch(
    '/v1/trips/:id/driver',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ body: overrideTripDriverSchema }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        body: {
          type: 'object',
          properties: { driverId: { type: 'string', nullable: true } },
        },
        ...requestSchemas({ params: tripIdParam }),
        operationId: 'overrideTripDriver',
        summary: 'Assign or clear the trip driver',
        description:
          "Manually sets the driver of a trip, or clears it with `driverId: null`. The change is also applied to the trip's Activity rows and to the vehicle's violation Activities inside the trip window, so Driving Scores are recomputed for the new driver. Requires MANAGER or above (403 otherwise). Responds 404 if the trip or driver is not found.",
        tags: ['trips'],
        params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
        response: tripDriverOverrideResponses.response,
      },
      config: { responseSchemas: tripDriverOverrideResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = tripIdParam.parse(request.params);
      const { driverId } = overrideTripDriverSchema.parse(request.body);

      // Tenant scope: the trip must belong to the caller's org (via its vehicle).
      const existing = await findTripInOrganization(fastify.prisma, id, organizationId);
      if (!existing) {
        notFound('Trip not found');
      }

      // RBAC: grant-restricted USERs may only mutate trips for accessible vehicles.
      if (!(await canAccessVehicle(fastify, request, existing.vehicleId))) {
        notFound('Trip not found');
      }

      if (driverId) {
        const driver = await findDriverInOrganization(fastify.prisma, driverId, organizationId);
        if (!driver) {
          notFound('Driver not found');
        }
      }

      const trip = await overrideTripDriver(fastify.prisma, existing, driverId);

      let driver = null;
      if (trip.driverId) {
        driver = await findDriverContact(fastify.prisma, trip.driverId);
      }

      if ((existing.driverId ?? null) !== (trip.driverId ?? null)) {
        auditLog(fastify, {
          action: AuditAction.TRIP_DRIVER_OVERRIDDEN,
          actor: buildAuditActor(request),
          target: { type: 'trip', id, name: trip.Vehicle.name },
          changes: {
            before: { driverId: existing.driverId ?? null },
            after: { driverId: trip.driverId ?? null },
          },
          result: 'success',
        });
      }

      return reply.send({
        ...withMoney(trip),
        driver,
      });
    }
  );
}
