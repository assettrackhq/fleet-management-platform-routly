import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { resolveRecordTarget } from '../../services/records/resolveTarget.js';
import { readTimeline } from '../../services/records/timelinePage.js';
import { recordTypeParam, timelineQuerySchema, timelineResponses } from './schemas.js';

/**
 * One record's history: how it came to be, who changed it, what was said
 * about it, and the moments inside it, merged newest-first so a screen
 * renders one list instead of joining several endpoints itself.
 */
export default async function timelineRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);

  fastify.get(
    '/v1/records/:type/:id/timeline',
    {
      schema: {
        ...requestSchemas({ params: recordTypeParam }),
        ...requestSchemas({ query: timelineQuerySchema }),
        operationId: 'getRecordTimeline',
        summary: "Read a record's timeline",
        description:
          'Merges a trip, activity, event, fuel event, maintenance record, vehicle or driver into one newest-first history: its creation, field changes with before/after values, notes, and moments inside it (trip start and end, activities overlapping the trip, geofence entries and exits inside it). Cursor-paginated; filter by kind. Responds 404 when the record is unknown or outside the caller\u2019s organisation.',
        tags: ['records'],
        params: {
          type: 'object',
          properties: { type: { type: 'string' }, id: { type: 'string' } },
          required: ['type', 'id'],
        },
        response: timelineResponses.response,
      },
      config: { responseSchemas: timelineResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { type, id } = recordTypeParam.parse(request.params);
      const query = timelineQuerySchema.parse(request.query);
      await resolveRecordTarget(fastify.prisma, organizationId, type, id, request);

      return reply.send(await readTimeline(fastify.prisma, organizationId, type, id, query));
    }
  );
}
