import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { listEventsWithVehicle } from '../../services/events/eventPages.js';
import { parseQuery, resolveDateRange } from './helpers.js';
import { eventListResponses } from './responses.js';
import { eventQuerySchema } from './schemas.js';

/**
 * Event list routes
 */
async function eventListRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/events
   * List all events with pagination and filtering
   */
  fastify.get(
    '/v1/events',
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
            type: { type: 'string' },
            types: { type: 'string' },
            from: { type: 'string', format: 'date-time' },
            to: { type: 'string', format: 'date-time' },
            date: { type: 'string', format: 'date' },
          },
        },
        operationId: 'listEvents',
        summary: 'List events',
        description:
          'Lists telematics events (trip ends, harsh driving, alerts and so on) of the organization, newest first. Paginated (default 20, max 100); filter by vehicle, event type and time range or one day. Users restricted to some vehicles only see events of those vehicles.',
        tags: ['events'],
        response: eventListResponses.response,
      },
      config: { responseSchemas: eventListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = parseQuery(eventQuerySchema, request.query);
      if (!query) return;
      const { page = 1, limit = 20, vehicleId, type, types, from, to, date } = query;
      const range = resolveDateRange({ date, from, to });
      const rangeFrom = range.from;
      const rangeTo = range.to;

      // Build where clause with organization filter
      const where: Prisma.EventWhereInput = {};

      // Filter by organization through vehicle relation
      if (organizationId) {
        where.Vehicle = { organizationId };
      }

      // RBAC: scope events to the caller's accessible vehicle set.
      const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
      if (vehicleId) {
        if (accessibleIds !== null && !accessibleIds.includes(vehicleId)) {
          return reply.send({ data: [], pagination: { page, limit, total: 0, totalPages: 0 } });
        }
        where.vehicleId = vehicleId;
      } else if (accessibleIds !== null) {
        where.vehicleId = { in: accessibleIds };
      }

      if (type) {
        where.type = type;
      } else if (types) {
        where.type = { in: types.split(',') };
      }

      if (rangeFrom || rangeTo) {
        where.timestamp = {};
        if (rangeFrom) where.timestamp.gte = rangeFrom;
        if (rangeTo) where.timestamp.lte = rangeTo;
      }

      const { total, events } = await listEventsWithVehicle(fastify.prisma, where, page, limit);

      return reply.send({
        data: events,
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

export default eventListRoutes;
