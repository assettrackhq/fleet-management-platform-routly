import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { listPlans } from '../../services/maintenance/index.js';
import { latestRecords } from '../../services/maintenance/journal.js';
import { presentPlan, presentRecord } from './present.js';
import { buildRecordWhere } from './records.helpers.js';
import { summaryResponses } from './responses.js';
import { summaryQuery } from './schemas.js';

/**
 * The maintenance overview in one call.
 *
 * Counters over every enabled plan the caller may see, the worst standings
 * first for the attention list, and the latest journal rows. The tiles and
 * the attention list read the same rows — a counter that disagrees with the
 * list it points at is how a fleet stops trusting either.
 */
export default async function maintenanceSummaryRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/maintenance/summary',
    {
      schema: {
        ...requestSchemas({ query: summaryQuery }),
        operationId: 'getMaintenanceSummary',
        summary: 'Get the maintenance overview',
        description:
          'Counters over every enabled plan the caller may access (total, ok, due soon, overdue), the worst standings first as the attention list, and the latest journal rows with their positions and attachments, in one call. Any role; plans and rows are scoped to the vehicles the caller may access.',
        tags: ['maintenance'],
        response: summaryResponses.response,
      },
      config: { responseSchemas: summaryResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = summaryQuery.parse(request.query);

      const rows = await listPlans(fastify, organizationId, {});
      const visible = [];
      for (const row of rows) {
        if (await canAccessVehicle(fastify, request, row.plan.vehicleId)) visible.push(row);
      }

      const counters = { total: 0, ok: 0, dueSoon: 0, overdue: 0 };
      const attention = [];
      for (const row of visible) {
        counters.total += 1;
        if (row.standing.status === 'OK') counters.ok += 1;
        else if (row.standing.status === 'DUE_SOON') counters.dueSoon += 1;
        else counters.overdue += 1;
        // Already worst-first from listPlans: overdue, then due soon, least remaining first.
        if (row.standing.status !== 'OK' && attention.length < query.attentionLimit) {
          attention.push(row);
        }
      }

      const scoped = await buildRecordWhere(fastify, request, organizationId, {});
      const recent =
        'empty' in scoped ? [] : await latestRecords(fastify, scoped.where, query.recentLimit);

      return reply.send({
        counters,
        attention: attention.map(presentPlan),
        recent: recent.map(presentRecord),
      });
    }
  );
}
