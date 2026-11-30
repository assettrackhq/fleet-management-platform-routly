import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { fetchNames, fetchViolations } from '../../../services/driving/fetch.js';
import { violationCost } from '../../../services/driving/score.js';
import { validationError } from '../../../utils/httpErrors.js';
import { fallbackFilters, isEmpty, loadContext } from './context.js';
import { decodeCursor, encodeCursor } from './cursor.js';
import {
  drivingQuerySchema,
  mapResponses,
  violationsQuerySchema,
  violationsResponses,
} from './schemas.js';

const SEVERITY_RANK: Record<string, number> = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 };

/**
 * The violations themselves: a paged feed and the map's pins. Neither scores
 * anything, so neither loads a trip.
 */
export async function registerViolationRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/analytics/driving/violations',
    {
      schema: {
        ...requestSchemas({ query: violationsQuerySchema }),
        operationId: 'listDrivingViolations',
        summary: 'List Driving Score violations',
        description:
          'Lists the violations that count toward the Driving Score, newest first, with criterion, severity, tier, measured value, cost, driver, vehicle and start/end coordinates. Cursor-paginated: pass `page.nextCursor` as `cursor` for the next page (limit default 50, max 500). Users restricted to some vehicles only see those.',
        tags: ['driving'],
        response: violationsResponses.response,
      },
      config: { responseSchemas: violationsResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const query = violationsQuerySchema.parse(request.query);
      const ctx = await loadContext(fastify, request, query);
      const empty = { rows: [], page: { limit: query.limit, nextCursor: null } };
      if (!ctx) return reply.send({ ...empty, filters: fallbackFilters(query) });
      if (isEmpty(ctx)) return reply.send({ ...empty, filters: ctx.filters });

      const cursor = query.cursor ? decodeCursor(query.cursor) : null;
      if (query.cursor && !cursor) {
        return validationError('Invalid cursor', [
          { field: 'cursor', message: 'Cursor is malformed', code: 'invalid_string' },
        ]);
      }

      // One page and one row past it, ordered and cut in SQL: whether there
      // is a next page is the only thing the extra row is for.
      const fetched = await fetchViolations(fastify.prisma, {
        vehicleIds: ctx.vehicleIds,
        driverIds: query.driverIds,
        from: ctx.effectiveFrom,
        to: ctx.toExclusive,
        criteria: ctx.criteria,
        tiers: query.tiers,
        severity: query.severity,
        minValue: query.minValue,
        before: cursor ?? undefined,
        newestFirst: true,
        limit: query.limit + 1,
      });
      const hasMore = fetched.length > query.limit;
      const rows = hasMore ? fetched.slice(0, query.limit) : fetched;
      const last = rows[rows.length - 1];
      const names = await fetchNames(fastify.prisma, rows);

      return reply.send({
        rows: rows.map((v) => ({
          id: v.id,
          dateTime: v.begin.toISOString(),
          vehicle: { id: v.vehicleId, name: names.vehicleNames.get(v.vehicleId)?.name ?? null },
          driver: v.driverId
            ? { id: v.driverId, name: names.driverNames.get(v.driverId) ?? null }
            : null,
          criterion: { slug: v.type, name: names.criterionNames.get(v.type) ?? v.type },
          value: v.value,
          severity: v.severity,
          tier: v.tier,
          place: null,
          to: v.endLat != null && v.endLon != null ? { lat: v.endLat, lon: v.endLon } : null,
          from: v.lat != null && v.lon != null ? { lat: v.lat, lon: v.lon } : null,
          weight: v.weight,
          cost: violationCost(v, ctx.opts),
          durationSec: v.durationSec,
          distanceKm: v.distanceKm,
          endTime: v.end?.toISOString() ?? null,
          activityId: v.id,
          tripId: v.tripId,
        })),
        page: {
          limit: query.limit,
          nextCursor: hasMore && last ? encodeCursor(last.begin, last.id) : null,
        },
        filters:
          query.minValue !== undefined ? { ...ctx.filters, minValue: query.minValue } : ctx.filters,
      });
    }
  );

  fastify.get(
    '/v1/analytics/driving/violations/map',
    {
      schema: {
        ...requestSchemas({ query: drivingQuerySchema }),
        operationId: 'listDrivingViolationPins',
        summary: 'List violation pins for a map',
        description:
          'Returns violation locations for a map, clustered on a fixed grid of about 100 m: latitude, longitude, count and the worst severity per pin. Violations without coordinates are counted in `total` but get no pin. Not paginated; same filters and access rules as listDrivingViolations.',
        tags: ['driving'],
        response: mapResponses.response,
      },
      config: { responseSchemas: mapResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const query = drivingQuerySchema.parse(request.query);
      const ctx = await loadContext(fastify, request, query);
      if (!ctx) return reply.send({ pins: [], total: 0, filters: fallbackFilters(query) });
      if (isEmpty(ctx)) return reply.send({ pins: [], total: 0, filters: ctx.filters });

      const violations = await fetchViolations(fastify.prisma, {
        vehicleIds: ctx.vehicleIds,
        driverIds: query.driverIds,
        from: ctx.effectiveFrom,
        to: ctx.toExclusive,
        criteria: ctx.criteria,
        tiers: query.tiers,
      });

      // No viewport parameter on the request, so pins cluster at a fixed
      // 3 decimals (~111 m). Coordinate-less rows never reach the map; the
      // totals still count them, and the feed below the map lists them.
      const pins = new Map<string, { lat: number; lon: number; count: number; severity: string }>();
      for (const v of violations) {
        if (v.lat == null || v.lon == null) continue;
        const lat = Math.round(v.lat * 1000) / 1000;
        const lon = Math.round(v.lon * 1000) / 1000;
        const key = `${lat},${lon}`;
        const pin = pins.get(key);
        if (!pin) {
          pins.set(key, { lat, lon, count: 1, severity: v.severity });
        } else {
          pin.count += 1;
          if ((SEVERITY_RANK[v.severity] ?? 0) > (SEVERITY_RANK[pin.severity] ?? 0)) {
            pin.severity = v.severity;
          }
        }
      }

      return reply.send({
        pins: [...pins.values()],
        total: violations.length,
        filters: ctx.filters,
      });
    }
  );
}
