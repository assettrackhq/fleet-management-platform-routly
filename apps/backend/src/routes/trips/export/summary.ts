import { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { expandGroupDescendants, resolveVehicleScope } from '../../../lib/rbac/index.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { tripSummarySeries, tripSummaryTotals } from '../../../services/trips/summary.js';
import { tripSummaryResponses } from '../responses.js';
import { buildTripsSummaryResponse } from './helpers.js';
import { summaryQuerySchema } from './schemas.js';

const EMPTY_SUMMARY = {
  total_trips: 0n,
  total_distance: 0,
  total_duration: 0,
  business: 0n,
  personal: 0n,
  commute: 0n,
  unclassified: 0n,
};

/**
 * Trip summary route
 */
export async function summaryRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/trips/summary - Get aggregated trip summary
   */
  fastify.get(
    '/v1/trips/summary',
    {
      schema: {
        ...requestSchemas({ query: summaryQuerySchema }),
        operationId: 'getTripsSummary',
        summary: 'Get aggregated trip statistics',
        description:
          'Returns trip totals (count, distance in km, duration, counts per trip type) for trips that started between `from` and `to`, plus a time series grouped by day, week or month. Accepts the list filters — vehicles, types, driver, group with sub-groups, minimum distance. Users restricted to some vehicles only see those vehicles.',
        tags: ['trips'],
        querystring: {
          type: 'object',
          required: ['from', 'to'],
          properties: {
            from: { type: 'string', format: 'date-time' },
            to: { type: 'string', format: 'date-time' },
            vehicleId: { type: 'string' },
            vehicleIds: { type: 'string', description: 'Comma-separated vehicle IDs' },
            tripTypes: { type: 'string', description: 'Comma-separated trip types' },
            driverId: { type: 'string' },
            groupId: { type: 'string' },
            minDistance: { type: 'number' },
            groupBy: { type: 'string', default: 'day' },
          },
        },
        response: tripSummaryResponses.response,
      },
      config: { responseSchemas: tripSummaryResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = summaryQuerySchema.parse(request.query);
      const {
        from,
        to,
        vehicleId,
        vehicleIds,
        tripTypes,
        driverId,
        groupId,
        minDistance,
        groupBy,
      } = query;

      // RBAC: the same scope the trip list resolves — the vehicles this
      // request filters by (`vehicleIds` wins over `vehicleId`), intersected
      // with the caller's grants. No reachable vehicle is an empty summary.
      const wantedVehicles =
        vehicleIds && vehicleIds.length > 0 ? vehicleIds : vehicleId ? [vehicleId] : null;
      const scope = await resolveVehicleScope(fastify, request, { vehicleIds: wantedVehicles });
      if (scope.kind === 'none') {
        return reply.send(buildTripsSummaryResponse(EMPTY_SUMMARY, []));
      }
      const vehicleFilter =
        scope.kind === 'ids'
          ? Prisma.sql`AND t."vehicle_id" IN (${Prisma.join(scope.ids.map((id) => Prisma.sql`${id}::uuid`))})`
          : Prisma.empty;

      // The same subtree rule the list filter follows: a group names everything below it.
      const groupFilter = groupId
        ? Prisma.sql`AND t."vehicle_id" IN (SELECT id FROM "vehicle" WHERE "organization_id" = ${organizationId}::uuid AND "group_id" IN (${Prisma.join(
            (await expandGroupDescendants(fastify, organizationId, [groupId])).map(
              (id) => Prisma.sql`${id}::uuid`
            )
          )}))`
        : Prisma.empty;

      const typeFilter =
        tripTypes && tripTypes.length > 0
          ? Prisma.sql`AND d."trip_type" IN (${Prisma.join(tripTypes)})`
          : Prisma.empty;

      const driverFilter = driverId
        ? Prisma.sql`AND t."driver_id" = ${driverId}::uuid`
        : Prisma.empty;
      const distanceFilter =
        minDistance !== undefined ? Prisma.sql`AND t.distance >= ${minDistance}` : Prisma.empty;

      // Organization filter via Vehicle join
      const orgFilter = organizationId
        ? Prisma.sql`AND v."organization_id" = ${organizationId}::uuid`
        : Prisma.empty;

      const filters = Prisma.sql`${vehicleFilter} ${groupFilter} ${typeFilter} ${driverFilter} ${distanceFilter}`;

      const window = { from, to, filters, orgFilter };
      const [totals] = await tripSummaryTotals(fastify.prisma, window);
      const seriesResult = await tripSummarySeries(fastify.prisma, window, groupBy);

      return reply.send(buildTripsSummaryResponse(totals, seriesResult));
    }
  );
}
