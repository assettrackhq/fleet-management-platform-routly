import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { requestSchemas } from '../../lib/openapi/request.js';
import {
  expandGroupDescendants,
  resolveVehicleScope,
  toVehicleIdFilter,
} from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { stateListAjv } from '../../schemas/common.js';
import {
  type LiveStatus,
  loadStateDisplays,
  matchesStatus,
  resolveStateFilter,
  type StatusMatch,
  scopeToStates,
} from '../../services/fleetStream/activeStates/index.js';
import { getOfflineThresholdMinutes } from '../../services/settings.js';
import { summaryStats } from '../../services/vehicles/summaryStats.js';
import { findSummaryVehicles } from '../../services/vehicles/summaryVehicles.js';
import { badRequest } from '../../utils/httpErrors.js';
import { computeVehicleStatus, getOfflineThresholdMs, resolveRange } from './helpers.js';
import { fleetSummaryResponses, type fleetSummarySchema } from './responses.js';
import { summaryQuerySchema } from './summarySchemas.js';
import { countStates } from './summaryStates.js';

// Fleet summary cache TTL: 45 seconds (balances freshness with performance)
const FLEET_SUMMARY_CACHE_TTL = 45;
const FLEET_SUMMARY_CACHE_PREFIX = 'fleet-summary:';

async function summaryRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/vehicles/summary
   * Get fleet summary stats without loading all vehicle data
   */
  fastify.get(
    '/v1/vehicles/summary',
    {
      schema: {
        ...requestSchemas({ query: summaryQuerySchema }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        querystring: {
          type: 'object',
          properties: {
            date: { type: 'string', format: 'date' },
            from: { type: 'string', format: 'date' },
            to: { type: 'string', format: 'date' },
            groupId: { type: 'string' },
            state: stateListAjv,
          },
        },
        operationId: 'getFleetSummary',
        summary: 'Get fleet summary statistics',
        description:
          'Returns fleet-wide counts by live status (moving, parked, idle, offline) and by each state the unit list shows (highest priority first, with its display settings; a towed asset is never counted idling), plus total distance, trips, speeding and harsh-driving events and idle minutes for a day or date range, without loading each vehicle. An optional group filter includes subgroups; an optional state filter counts only vehicles holding any of the listed active states. Cached for about 45 seconds. Users restricted to specific vehicles are counted over those only.',
        tags: ['vehicles'],
        response: fleetSummaryResponses.response,
      },
      config: { responseSchemas: fleetSummaryResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = summaryQuerySchema.parse(request.query);
      const { start, endExclusive } = resolveRange({
        from: query.from,
        to: query.to,
        date: query.date,
      });
      const offlineThresholdMinutes = await getOfflineThresholdMinutes(fastify, organizationId);
      const offlineThresholdMs = getOfflineThresholdMs(offlineThresholdMinutes);

      // RBAC: restrict grant-limited USERs to their accessible vehicle set.
      const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));

      // The strip above the table has to count the same vehicles the table
      // lists, subtree included, or filtering by a depot leaves the KPIs
      // describing a fleet that is no longer on screen.
      const groupIds = query.groupId
        ? await expandGroupDescendants(fastify, requireOrganizationId(request), [query.groupId])
        : null;

      // Cache key includes org ID, the full window (start + end), AND the RBAC
      // scope so a restricted USER never reads an org-wide cached summary.
      const scopeKey =
        accessibleIds === null ? 'all' : `ids:${[...accessibleIds].sort().join(',')}`;
      const cacheKey = `${FLEET_SUMMARY_CACHE_PREFIX}${organizationId}:${start.toISOString().slice(0, 10)}:${endExclusive.toISOString().slice(0, 10)}:${offlineThresholdMinutes}:${scopeKey}:g:${query.groupId ?? ''}:st:${query.state?.join(',') ?? ''}`;

      const cached = await fastify.cache.get<z.infer<typeof fleetSummarySchema>>(cacheKey);

      if (cached) {
        return reply.send(cached);
      }

      // Get all active vehicles with minimal data (RBAC-scoped), narrowed to
      // the requested states the same way the list narrows them: configured
      // states in the `where`, statuses after positions load, below.
      const baseWhere: Record<string, unknown> = {
        archivedAt: null,
        organizationId,
        ...(accessibleIds !== null ? { id: { in: accessibleIds } } : {}),
        ...(groupIds !== null ? { groupId: { in: groupIds } } : {}),
      };
      let where = baseWhere;
      let statusMatch: StatusMatch | undefined;
      const displays = await loadStateDisplays(fastify.prisma, organizationId);
      if (query.state !== undefined) {
        const resolved = resolveStateFilter(query.state, displays, badRequest);
        ({ where, match: statusMatch } = await scopeToStates(fastify.prisma, baseWhere, resolved));
      }
      const vehicles = await findSummaryVehicles(fastify, where);

      const allVehicleIds = vehicles.map((v) => v.id);

      // Collect idents for bulk queries
      const idents: string[] = [];
      const vehicleIdentMap = new Map<string, string>();

      for (const vehicle of vehicles) {
        if (vehicle.ident) {
          idents.push(vehicle.ident);
          vehicleIdentMap.set(vehicle.id, vehicle.ident);
        }
      }

      // Bulk query latest positions from ClickHouse
      const positionsByIdent = await fastify.telemetry.getLatestPositionsByIdentBulk(idents);

      // Listed statuses narrow the counted set after positions load, the same
      // way the list narrows it. Everything below — total, status
      // counts, daily stats — describes the narrowed set.
      let vehicleIds = allVehicleIds;
      if (statusMatch !== undefined) {
        const match = statusMatch;
        vehicleIds = vehicles
          .filter((vehicle) => {
            const ident = vehicleIdentMap.get(vehicle.id);
            const position = ident ? (positionsByIdent.get(ident) ?? null) : null;
            const status = computeVehicleStatus(position, {
              offlineThresholdMs,
              assetClass: vehicle.assetClass,
            });
            return matchesStatus(match, status, vehicle.id);
          })
          .map((vehicle) => vehicle.id);
      }
      const counted = new Set(vehicleIds);
      const total = counted.size;

      // Compute status counts
      let moving = 0;
      let stopped = 0;
      let idle = 0;
      let offline = 0;
      const countedStatuses: Array<{ id: string; status: LiveStatus }> = [];

      for (const vehicle of vehicles) {
        if (!counted.has(vehicle.id)) continue;
        const ident = vehicleIdentMap.get(vehicle.id);
        const position = ident ? (positionsByIdent.get(ident) ?? null) : null;
        const status = computeVehicleStatus(position, {
          offlineThresholdMs,
          assetClass: vehicle.assetClass,
        });
        countedStatuses.push({ id: vehicle.id, status });
        switch (status) {
          case 'moving':
            moving++;
            break;
          case 'idle':
            idle++;
            break;
          case 'parked':
            stopped++;
            break;
          default:
            offline++;
            break;
        }
      }

      const response = {
        total,
        statusCounts: { moving, stopped, idle, offline },
        stateCounts: await countStates(fastify, countedStatuses, displays),
        dailyStats: await summaryStats(fastify, vehicleIds, start, endExclusive),
        date: start.toISOString().slice(0, 10),
      };

      // Cache the response for 45 seconds
      await fastify.cache.set(cacheKey, response, FLEET_SUMMARY_CACHE_TTL);

      return reply.send(response);
    }
  );
}

export default summaryRoutes;
