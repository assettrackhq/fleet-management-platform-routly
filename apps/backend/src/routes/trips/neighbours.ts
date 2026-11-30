import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { neighboursIn, recordNeighboursSchema } from '../../lib/neighbours.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { responseSchemas } from '../../lib/openapi/response.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { listTripIds } from '../../services/trips/list.js';
import { tripOrderBy } from './listSort.js';
import { tripListWhere } from './listWhere.js';
import { tripIdParam, tripNeighboursQuerySchema } from './schemas.js';

const tripNeighboursResponses = responseSchemas({ 200: recordNeighboursSchema });

/**
 * GET /v1/trips/:id/neighbours — the trips either side of one trip in the
 * logbook as the list would order it under the same filters.
 *
 * note: reads the ids of the whole filtered list in order, one narrow index
 * scan; a logbook filtered to hundreds of thousands of trips would want a
 * keyset comparison on the sort column instead.
 */
export async function neighbourRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/trips/:id/neighbours',
    {
      schema: {
        ...requestSchemas({ params: tripIdParam }),
        ...requestSchemas({ query: tripNeighboursQuerySchema }),
        operationId: 'getTripNeighbours',
        summary: "Read a trip's previous and next trip",
        description:
          'Takes the trip list filters and order (`sort`, `dir`, vehicle, group, driver, type, start-time and minimum-distance filters) and answers which trips come before and after this one, its 1-based position and the list total. `position` is null and both neighbours are null when the filters leave the trip out. Users restricted to some vehicles only see trips of those vehicles.',
        tags: ['trips'],
        params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
        response: tripNeighboursResponses.response,
      },
      config: { responseSchemas: tripNeighboursResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = tripIdParam.parse(request.params);
      const query = tripNeighboursQuerySchema.parse(request.query);

      const where = await tripListWhere(fastify, request, organizationId, query);
      if (where === null) return reply.send(neighboursIn([], id));

      const rows = await listTripIds(fastify.prisma, where, tripOrderBy(query.sort, query.dir));
      return reply.send(
        neighboursIn(
          rows.map((row) => row.id),
          id
        )
      );
    }
  );
}
