import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../../lib/openapi/request.js';
import {
  fetchDrivingDataset,
  fetchTrips,
  fetchViolations,
} from '../../../services/driving/fetch.js';
import { buildDaily, buildSummary, type SummaryBy } from '../../../services/driving/report.js';
import { fallbackFilters, isEmpty, loadContext } from './context.js';
import {
  type DrivingFilters,
  dailyResponses,
  drivingQuerySchema,
  summaryQuerySchema,
  summaryResponses,
} from './schemas.js';

function emptySummary(filters: DrivingFilters) {
  return {
    rows: [],
    fleet: {
      trips: 0,
      distanceKm: 0,
      durationSec: 0,
      avgScore: null,
      avgScoreViolators: null,
      violations: 0,
      violationsPer100km: 0,
      costPer100km: 0,
    },
    trend: { first: null, second: null, changePct: null },
    criteria: [],
    filters,
  };
}

/** The two scored views: per object (with the fleet rollup) and per day. */
export async function registerSummaryRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/analytics/driving/summary',
    {
      schema: {
        ...requestSchemas({ query: summaryQuerySchema }),
        operationId: 'getDrivingScoreSummary',
        summary: 'Get Driving Score summary',
        description:
          'Returns the Driving Score for a period: one row per driver, vehicle or the whole fleet (`by`), with trips, distance, violations, cost, score (0-100) and level, plus a fleet rollup, a trend between the two halves of the period, and the cost share of each criterion. Empty result when the fleet has no accessible vehicles or no scoring criteria. Users restricted to some vehicles only see those.',
        tags: ['driving'],
        response: summaryResponses.response,
      },
      config: { responseSchemas: summaryResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const query = summaryQuerySchema.parse(request.query);
      const by = query.by as SummaryBy;
      const ctx = await loadContext(fastify, request, query);
      if (!ctx) return reply.send(emptySummary(fallbackFilters(query)));
      if (isEmpty(ctx)) return reply.send(emptySummary(ctx.filters));

      const dataset = await fetchDrivingDataset(fastify.prisma, {
        vehicleIds: ctx.vehicleIds,
        driverIds: query.driverIds,
        from: ctx.effectiveFrom,
        to: ctx.toExclusive,
        criteria: ctx.criteria,
        tiers: query.tiers,
      });
      const summary = buildSummary({
        dataset,
        by,
        from: ctx.effectiveFrom,
        to: ctx.toExclusive,
        opts: ctx.opts,
        criteriaOrder: ctx.criteria,
      });
      return reply.send({ ...summary, filters: ctx.filters });
    }
  );

  fastify.get(
    '/v1/analytics/driving/daily',
    {
      schema: {
        ...requestSchemas({ query: drivingQuerySchema }),
        operationId: 'getDrivingScoreDaily',
        summary: 'Get daily Driving Score',
        description:
          'Returns the Driving Score day by day for a period, grouped by calendar day in the user time zone: distance in km, score (null when no qualifying mileage) and points lost per criterion. Same filters and access rules as getDrivingScoreSummary.',
        tags: ['driving'],
        response: dailyResponses.response,
      },
      config: { responseSchemas: dailyResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const query = drivingQuerySchema.parse(request.query);
      const ctx = await loadContext(fastify, request, query);
      if (!ctx) return reply.send({ days: [], filters: fallbackFilters(query) });
      if (isEmpty(ctx)) return reply.send({ days: [], filters: ctx.filters });

      // No names on a day: violations and mileage only.
      const filter = {
        vehicleIds: ctx.vehicleIds,
        driverIds: query.driverIds,
        from: ctx.effectiveFrom,
        to: ctx.toExclusive,
        criteria: ctx.criteria,
        tiers: query.tiers,
      };
      const [violations, trips] = await Promise.all([
        fetchViolations(fastify.prisma, filter),
        fetchTrips(fastify.prisma, filter),
      ]);
      return reply.send({
        days: buildDaily({
          dataset: { violations, trips },
          from: ctx.effectiveFrom,
          to: ctx.toExclusive,
          timeZone: ctx.timeZone,
          opts: ctx.opts,
        }),
        filters: ctx.filters,
      });
    }
  );
}
