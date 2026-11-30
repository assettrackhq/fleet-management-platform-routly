import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import {
  findEventDetail,
  findVehicleOwner,
  listVehicleEventsPage,
} from '../../services/events/eventPages.js';
import { notFound } from '../../utils/httpErrors.js';
import { parseQuery, resolveDateRange } from './helpers.js';
import { eventDetailResponses, vehicleEventsResponses } from './responses.js';
import { eventIdParam, eventQuerySchema, vehicleIdParam } from './schemas.js';

/**
 * Event detail routes
 */
async function eventDetailRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/events/:id
   * Get event by ID
   */
  fastify.get(
    '/v1/events/:id',
    {
      schema: {
        ...requestSchemas({ params: eventIdParam }),
        operationId: 'getEvent',
        summary: 'Get an event',
        description:
          'Returns one event with its vehicle and related events. Responds 404 if the event is in another organization or on a vehicle the caller cannot access.',
        tags: ['events'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: eventDetailResponses.response,
      },
      config: { responseSchemas: eventDetailResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = request.params as { id: string };
      const organizationId = requireOrganizationId(request);

      const event = await findEventDetail(fastify.prisma, id);

      // Check event exists and belongs to user's organization
      if (!event || (organizationId && event.Vehicle?.organizationId !== organizationId)) {
        notFound('Event not found');
      }

      // RBAC: grant-restricted USERs may only view events for accessible vehicles.
      if (event.vehicleId && !(await canAccessVehicle(fastify, request, event.vehicleId))) {
        notFound('Event not found');
      }

      return reply.send(event);
    }
  );

  /**
   * GET /v1/vehicles/:id/events
   * Get events for a specific vehicle
   */
  fastify.get(
    '/v1/vehicles/:id/events',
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
            type: { type: 'string' },
            types: { type: 'string' },
            from: { type: 'string', format: 'date-time' },
            to: { type: 'string', format: 'date-time' },
            date: { type: 'string', format: 'date' },
          },
        },
        ...requestSchemas({ params: vehicleIdParam }),
        operationId: 'listVehicleEvents',
        summary: 'List events of a vehicle',
        description:
          'Lists events of one vehicle, newest first. Paginated (default 20, max 100); filter by event type and time range or one day. Responds 404 if the vehicle is not accessible to the caller.',
        tags: ['events', 'vehicles'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: vehicleEventsResponses.response,
      },
      config: { responseSchemas: vehicleEventsResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = vehicleIdParam.parse(request.params);
      const organizationId = requireOrganizationId(request);
      const query = parseQuery(eventQuerySchema, request.query);
      if (!query) return;
      const { page = 1, limit = 20, type, types, from, to, date } = query;
      const range = resolveDateRange({ date, from, to });
      const rangeFrom = range.from;
      const rangeTo = range.to;

      // Check if vehicle exists and belongs to user's organization
      const vehicle = await findVehicleOwner(fastify.prisma, id);

      if (!vehicle || (organizationId && vehicle.organizationId !== organizationId)) {
        notFound('Vehicle not found');
      }

      // RBAC: grant-restricted USERs may only view events for accessible vehicles.
      if (!(await canAccessVehicle(fastify, request, id))) {
        notFound('Vehicle not found');
      }

      // Build where clause
      const where: Prisma.EventWhereInput = { vehicleId: id };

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

      const { total, events } = await listVehicleEventsPage(fastify.prisma, where, page, limit);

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

export default eventDetailRoutes;
