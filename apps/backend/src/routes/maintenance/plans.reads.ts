import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { listPlans } from '../../services/maintenance/index.js';
import { presentPlan } from './present.js';
import { planListResponses } from './responses.js';
import { planQuery } from './schemas.js';

/** The read half: listing plans is open to anyone in the fleet. */
export async function planReadRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/maintenance/plans',
    {
      schema: {
        ...requestSchemas({ query: planQuery }),
        operationId: 'listMaintenancePlans',
        summary: 'List maintenance plans',
        description:
          'Returns service plans with their current standing (OK, DUE_SOON or OVERDUE), what is due next and the remaining distance, engine hours or days. Filter by vehicle or status; disabled plans are hidden by default. Limited to vehicles the caller may access. Not paginated.',
        tags: ['maintenance'],
        response: planListResponses.response,
      },
      config: { responseSchemas: planListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = planQuery.parse(request.query);
      const statuses = query.status
        ? Array.isArray(query.status)
          ? query.status
          : [query.status]
        : undefined;

      const rows = await listPlans(fastify, organizationId, {
        vehicleId: query.vehicleId,
        statuses,
        includeDisabled: query.includeDisabled,
      });

      // Filtered here rather than in the query: the grants are per vehicle and
      // the list is already small — a fleet has plans in the dozens, not the
      // thousands.
      const visible = [];
      for (const row of rows) {
        if (await canAccessVehicle(fastify, request, row.plan.vehicleId)) visible.push(row);
      }

      return reply.send({ data: visible.map(presentPlan) });
    }
  );
}
