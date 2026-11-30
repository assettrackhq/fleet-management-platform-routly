import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../../lib/logger/audit.js';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { resolveVehicleScope, scopeMatcher } from '../../../lib/rbac/index.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { classifyTrips, findTripsToClassify } from '../../../services/trips/classify.js';
import { badRequest } from '../../../utils/httpErrors.js';
import { bulkClassifyResponses } from '../responses.js';
import { bulkClassifySchema } from './schemas.js';

/**
 * Bulk classify route
 */
export async function classifyRoutes(fastify: FastifyInstance) {
  /**
   * POST /v1/trips/bulk-classify - Bulk classify trips by type
   *
   * The lookup and the write are both scoped, and they have to be separately:
   * this took a list of trip ids and wrote `tripType` to every one of them with
   * no filter but the ids themselves. `requireTenant` on the plugin proves the
   * caller belongs to *an* organisation; it says nothing about whose trips these
   * are. Any signed-in user could reclassify any trip in the database, in any
   * tenant, and a grant-restricted USER could reach vehicles they hold no grant
   * for. Every sibling route here — `detail`, `expenses` — already scopes by
   * `Vehicle: { organizationId }` and then asks `canAccessVehicle`; this one had
   * been written without either.
   */
  fastify.post(
    '/v1/trips/bulk-classify',
    {
      schema: {
        ...requestSchemas({ body: bulkClassifySchema }),
        operationId: 'bulkClassifyTrips',
        summary: 'Set the type of many trips',
        description:
          'Sets `tripType` (business, personal, commute or unclassified) on up to 100 trips in one call and returns how many were updated. Fails with 400 if any ID is unknown or not accessible; nothing is changed in that case.',
        tags: ['trips'],
        response: bulkClassifyResponses.response,
      },
      config: { responseSchemas: bulkClassifyResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { tripIds, tripType } = bulkClassifySchema.parse(request.body);
      const organizationId = requireOrganizationId(request);

      const trips = await findTripsToClassify(fastify.prisma, tripIds, organizationId);

      // Same message whether an id belongs to another tenant or does not exist:
      // telling them apart is how a caller enumerates another organisation.
      if (trips.length !== tripIds.length) {
        badRequest('Some trip IDs not found');
      }

      const inScope = scopeMatcher(await resolveVehicleScope(fastify, request));
      if (trips.some((trip) => !inScope(trip.vehicleId))) {
        badRequest('Some trip IDs not found');
      }

      const scopedIds = trips.map((trip) => trip.id);

      await classifyTrips(fastify.prisma, scopedIds, organizationId, tripType);

      const actor = buildAuditActor(request);
      for (const trip of trips) {
        if (trip.tripType === tripType) continue;
        auditLog(fastify, {
          action: AuditAction.TRIPS_BULK_CLASSIFIED,
          actor,
          target: { type: 'trip', id: trip.id, name: trip.Vehicle.name },
          changes: { before: { tripType: trip.tripType }, after: { tripType } },
          result: 'success',
        });
      }

      return reply.send({ updated: scopedIds.length, tripType });
    }
  );
}
