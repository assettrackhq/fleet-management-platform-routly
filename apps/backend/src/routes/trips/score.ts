import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { resolveDrivingOptions } from '../../services/driving/options.js';
import { scoreTripPage } from '../../services/driving/tripScore.js';
import { findTripInOrganization } from '../../services/trips/lookup.js';
import { notFound } from '../../utils/httpErrors.js';
import { tripScoreResponses } from './responses.js';
import { tripIdParam } from './schemas.js';

/**
 * Per-trip Driving Score.
 *
 * The trip card's score block reads this, and the trip list column is the
 * same figure in bulk (see `list.ts`). D is the trip's own mileage; the
 * violations are the vehicle's rows whose begin falls inside the trip
 * window, each keeping the driver it was recorded under.
 */
export async function scoreRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/trips/:id/driving-score',
    {
      schema: {
        ...requestSchemas({ params: tripIdParam }),
        operationId: 'getTripDrivingScore',
        summary: 'Get the Driving Score of a trip',
        description:
          "Returns the Driving Score of one trip: score (0-100 or null when the trip is too short), level, violation count and violation cost, calculated against the trip's own distance. Uses the organization's driving-score settings. Responds 404 if the trip is not accessible.",
        tags: ['trips'],
        response: tripScoreResponses.response,
      },
      config: { responseSchemas: tripScoreResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = tripIdParam.parse(request.params);
      const organizationId = requireOrganizationId(request);

      const trip = await findTripInOrganization(fastify.prisma, id, organizationId);
      if (!trip) {
        notFound('Trip not found');
      }
      if (!(await canAccessVehicle(fastify, request, trip.vehicleId))) {
        notFound('Trip not found');
      }

      const { opts, defaultCriteria } = await resolveDrivingOptions(fastify.prisma, organizationId);
      const scores = await scoreTripPage(
        fastify.prisma,
        [
          {
            id: trip.id,
            vehicleId: trip.vehicleId,
            startTime: trip.startTime,
            endTime: trip.endTime,
            distanceKm: trip.distance,
            durationSec: trip.duration,
          },
        ],
        defaultCriteria,
        opts
      );
      const scored = scores.get(trip.id);
      if (!scored) {
        notFound('Trip not found');
      }
      return reply.send({ ...scored, vehicleId: trip.vehicleId, driverId: trip.driverId });
    }
  );
}
