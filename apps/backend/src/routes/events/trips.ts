import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { tripEndOf } from '../../services/trips/tripEnd.js';
import { TRIP_WHERE } from '../../services/trips/tripShape.js';
import { parseQuery, resolveDateRange } from './helpers.js';
import { tripEventsResponses } from './responses.js';
import { eventQuerySchema } from './schemas.js';

/**
 * Trip events routes
 */
async function tripEventsRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/events/trips
   * Get trip events with calculated metrics
   */
  fastify.get(
    '/v1/events/trips',
    {
      schema: {
        ...requestSchemas({ query: eventQuerySchema }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'number', default: 1 },
            limit: { type: 'number', default: 20 },
            vehicleId: { type: 'string' },
            from: { type: 'string', format: 'date-time' },
            to: { type: 'string', format: 'date-time' },
            date: { type: 'string', format: 'date' },
          },
        },
        operationId: 'listTripEvents',
        summary: 'List trip-end events with metrics',
        description:
          "Lists closed trips as trip-end events (the id is the trip's), newest first, with duration, distance and speed figures computed for each trip. Paginated (default 20, max 100); filter by vehicle and time range or one day. For full trip records use listTrips instead.",
        tags: ['events'],
        response: tripEventsResponses.response,
      },
      config: { responseSchemas: tripEventsResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const query = parseQuery(eventQuerySchema, request.query);
      if (!query) return;
      const { page = 1, limit = 20, vehicleId, from, to, date } = query;
      const range = resolveDateRange({ date, from, to });
      const rangeFrom = range.from;
      const rangeTo = range.to;
      const organizationId = requireOrganizationId(request);

      // A trip is an activity; it is listed as the TRIP_END it stands for.
      const where: Prisma.ActivityWhereInput = { ...TRIP_WHERE };
      // SECURITY: scope to the caller's organization.
      if (organizationId) where.organizationId = organizationId;
      // RBAC: scope to the caller's accessible vehicle set.
      const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
      if (vehicleId) {
        if (accessibleIds !== null && !accessibleIds.includes(vehicleId)) {
          return reply.send({ data: [], pagination: { page, limit, total: 0, totalPages: 0 } });
        }
        where.vehicleId = vehicleId;
      } else if (accessibleIds !== null) {
        where.vehicleId = { in: accessibleIds };
      }
      if (rangeFrom || rangeTo) {
        where.end = {};
        if (rangeFrom) where.end.gte = rangeFrom;
        if (rangeTo) where.end.lte = rangeTo;
      }

      const [total, trips] = await Promise.all([
        fastify.prisma.activity.count({ where }),
        fastify.prisma.activity.findMany({
          where,
          include: { Vehicle: { select: { id: true, name: true, plateNumber: true } } },
          orderBy: { end: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
      ]);

      const formattedTrips = trips.map((trip) => {
        const { avgSpeed } = tripEndOf(trip).data;
        return {
          id: trip.id,
          vehicleId: trip.vehicleId,
          vehicle: trip.Vehicle,
          startTime: trip.begin,
          endTime: trip.end,
          duration: trip.durationS,
          distance: (trip.distanceM ?? 0) / 1000,
          maxSpeed: trip.maxSpeedKmh,
          avgSpeed,
          startLocation:
            trip.startLat && trip.startLon ? { lat: trip.startLat, lon: trip.startLon } : null,
        };
      });

      return reply.send({
        data: formattedTrips,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      });
    }
  );
}

export default tripEventsRoutes;
