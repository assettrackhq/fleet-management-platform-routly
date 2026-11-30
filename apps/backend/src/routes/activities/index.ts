import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { listActivitiesPage } from '../../services/activities/store.js';
import { summarizeActivities } from '../../services/activities/summary.js';
import { buildWhere, scopedVehicleIds } from '../../services/activities/where.js';
import activityDetailRoutes from './detail.js';
import { listQuery } from './query.js';
import { activityListResponses, activitySummaryResponses, QUERY_PROPERTIES } from './schemas.js';
import { activityUpdateRoutes } from './update.js';

/**
 * Activities: the intervals a timeline draws as spans.
 *
 * One `where` builder behind both endpoints, so the summary always describes
 * the list beside it. Two of them built separately drift, and a total that
 * disagrees with the rows under it is worse than no total.
 */
export default async function activityRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);

  fastify.get(
    '/v1/activities',
    {
      schema: {
        operationId: 'listActivities',
        summary: 'List activities',
        description:
          'Lists activities: time intervals derived from telemetry (trips, idling, violations, visits and more), newest first. Each has a begin, an end (null while still open), a `metrics` counter payload, severity, driver and vehicle. Paginated (default 100, max 500). Users restricted to some vehicles only see those vehicles.',
        tags: ['activities'],
        querystring: { type: 'object', properties: QUERY_PROPERTIES },
        response: activityListResponses.response,
      },
      config: { responseSchemas: activityListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = listQuery.parse(request.query);
      const where = await buildWhere(fastify, request, organizationId, query);

      const { total, data } = await listActivitiesPage(
        fastify.prisma,
        where,
        query.page,
        query.limit
      );

      return reply.send({
        data,
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.limit)),
        },
      });
    }
  );

  /**
   * How much of each, over the same filter.
   *
   * Grouped in the database rather than over a page of rows: a summary computed
   * from the first hundred results is a summary of the first hundred results,
   * which is not what anybody reads it as.
   */
  fastify.get(
    '/v1/activities/summary',
    {
      schema: {
        operationId: 'getActivitiesSummary',
        summary: 'Summarize activities by type',
        description:
          'Returns, for the same filters as listActivities, the number of activities per type, their total duration in seconds (closed intervals only) and how many are still open. Computed over every match, not one page; not paginated.',
        tags: ['activities'],
        querystring: { type: 'object', properties: QUERY_PROPERTIES },
        response: activitySummaryResponses.response,
      },
      config: { responseSchemas: activitySummaryResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = listQuery.parse(request.query);
      const vehicleIds = await scopedVehicleIds(fastify, request, query);
      const data = await summarizeActivities(fastify.prisma, organizationId, query, vehicleIds);

      return reply.send({ data, total: data.reduce((sum, row) => sum + row.count, 0) });
    }
  );

  await activityUpdateRoutes(fastify);

  // After the list and summary, so the published contract keeps its order.
  await fastify.register(activityDetailRoutes);
}
