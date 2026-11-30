import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { withOrgDisplay } from '../../services/events/displayOverride.js';
import { listEventTypeConfigs } from '../../services/events/eventPages.js';
import { visibleTo } from '../../services/events/visibleTo.js';
import { eventTypesResponses } from './responses.js';
import { eventTypesQuerySchema } from './schemas.js';

/**
 * Event types routes
 */
async function eventTypesRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/event-types
   * List event types (public, read-only) - accessible to all authenticated users
   */
  fastify.get(
    '/v1/event-types',
    {
      schema: {
        ...requestSchemas({ query: eventTypesQuerySchema }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        querystring: {
          type: 'object',
          properties: {
            domain: { type: 'string' },
            search: { type: 'string' },
            isActive: { type: 'boolean', default: true },
          },
        },
        operationId: 'listEventTypes',
        summary: 'List event types',
        description:
          'Lists the event type definitions (slug, name, domain, icon, color) that `type` filters and event rows refer to. Active types only by default. Not paginated; readable by any signed-in user.',
        tags: ['events'],
        response: eventTypesResponses.response,
      },
      config: { responseSchemas: eventTypesResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = eventTypesQuerySchema.parse(request.query);

      const where: Prisma.EventTypeConfigWhereInput = {
        ...visibleTo(organizationId),
        ...(query.isActive !== undefined && { isActive: query.isActive }),
        ...(query.domain && { domain: query.domain }),
      };
      if (query.search) {
        where.AND = [
          {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { slug: { contains: query.search, mode: 'insensitive' } },
            ],
          },
        ];
      }

      const eventTypes = await listEventTypeConfigs(fastify.prisma, where);
      const data = await withOrgDisplay(fastify.prisma, organizationId, eventTypes);

      return reply.send({ data, count: data.length });
    }
  );
}

export default eventTypesRoutes;
