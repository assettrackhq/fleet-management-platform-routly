import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { countEventsByType } from '../../services/events/eventPages.js';
import { parseQuery, resolveDateRange } from './helpers.js';
import { eventSummaryResponses } from './responses.js';
import { summaryQuerySchema } from './schemas.js';

/**
 * Event summary routes
 */
async function eventSummaryRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/events/summary
   * Get events summary (counts by type) for a time range
   */
  fastify.get(
    '/v1/events/summary',
    {
      schema: {
        ...requestSchemas({ query: summaryQuerySchema }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        querystring: {
          type: 'object',
          properties: {
            vehicleId: { type: 'string' },
            from: { type: 'string', format: 'date-time' },
            to: { type: 'string', format: 'date-time' },
            date: { type: 'string', format: 'date' },
          },
        },
        operationId: 'getEventsSummary',
        summary: 'Get event counts by type',
        description:
          'Returns the number of events per event type for a time range or one day, optionally for one vehicle. Users restricted to some vehicles only count events of those vehicles.',
        tags: ['events'],
        response: eventSummaryResponses.response,
      },
      config: { responseSchemas: eventSummaryResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = parseQuery(summaryQuerySchema, request.query);
      if (!query) return;
      const range = resolveDateRange({
        date: query.date,
        from: query.from,
        to: query.to,
      });
      const rangeFrom = range.from;
      const rangeTo = range.to;

      const where: Prisma.EventWhereInput = {};
      // Filter by organization through vehicle relation
      if (organizationId) {
        where.Vehicle = { organizationId };
      }
      // RBAC: scope events to the caller's accessible vehicle set.
      const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
      if (query.vehicleId) {
        if (accessibleIds !== null && !accessibleIds.includes(query.vehicleId)) {
          return reply.send({
            summary: {},
            total: 0,
            period: {
              from: rangeFrom ? rangeFrom.toISOString() : null,
              to: rangeTo ? rangeTo.toISOString() : null,
            },
          });
        }
        where.vehicleId = query.vehicleId;
      } else if (accessibleIds !== null) {
        where.vehicleId = { in: accessibleIds };
      }
      if (rangeFrom || rangeTo) {
        where.timestamp = {};
        if (rangeFrom) where.timestamp.gte = rangeFrom;
        if (rangeTo) where.timestamp.lte = rangeTo;
      }

      // Group by event type
      const result = await countEventsByType(fastify.prisma, where);

      return reply.send({
        summary: result,
        total: Object.values(result).reduce((a, b) => a + b, 0),
        period: {
          from: rangeFrom ? rangeFrom.toISOString() : null,
          to: rangeTo ? rangeTo.toISOString() : null,
        },
      });
    }
  );
}

export default eventSummaryRoutes;
