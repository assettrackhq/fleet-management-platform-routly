import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import {
  rollupDrivers,
  rollupFleet,
  rollupTrips,
  rollupVehicles,
} from '../../services/eco/EcoRollupService.js';
import { validationError } from '../../utils/httpErrors.js';
import { buildFilter, parseRange, resolveScope } from './ecodriving.helpers.js';
import {
  driversResponses,
  ecoQuerySchema,
  fleetResponses,
  tripsResponses,
  vehiclesResponses,
} from './ecodriving.schemas.js';

/**
 * Eco-driving analytics API.
 *
 * All routes are RBAC-scoped via resolveVehicleScope:
 *   - ADMIN / SUPER_ADMIN / MANAGER and ungranted USERs see all org vehicles,
 *   - grant-restricted USERs see only their accessible vehicles (and any
 *     explicit vehicleId filter is intersected with that set).
 * Rollups read per-trip ecoScore from the Postgres Event table.
 */
async function ecodrivingRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);

  fastify.get(
    '/v1/analytics/ecodriving/trips',
    {
      schema: {
        ...requestSchemas({ query: ecoQuerySchema }),
        operationId: 'listEcoDrivingTrips',
        summary: 'List eco-driving score per trip',
        description:
          'Lists scored trips in the period, newest first, each with eco score (0-100), level and a breakdown by fuel, idling, harsh driving, speeding and RPM. Returns at most `limit` trips (default 200, max 1000); not paginated. Level is Green (80 or more), Yellow (60-79) or Red (below 60). Users restricted to some vehicles only see those vehicles.',
        tags: ['ecodriving'],
        response: tripsResponses.response,
      },
      config: { responseSchemas: tripsResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const query = ecoQuerySchema.parse(request.query);
      const organizationId = requireOrganizationId(request);
      if (!organizationId) return reply.send({ from: query.from, to: query.to, trips: [] });
      const range = parseRange(query);
      if (!range)
        validationError('Invalid from/to date', [
          { field: 'from', message: 'Invalid date format', code: 'invalid_string' },
          { field: 'to', message: 'Invalid date format', code: 'invalid_string' },
        ]);

      const scope = await resolveScope(fastify, request, query);
      if ('empty' in scope) return reply.send({ from: query.from, to: query.to, trips: [] });

      const trips = await rollupTrips(
        fastify.prisma,
        buildFilter(organizationId, range, scope.vehicleIds, query.driverIds),
        query.limit ?? 200
      );
      return reply.send({ from: query.from, to: query.to, trips });
    }
  );

  fastify.get(
    '/v1/analytics/ecodriving/vehicles',
    {
      schema: {
        ...requestSchemas({ query: ecoQuerySchema }),
        operationId: 'getEcoDrivingVehicles',
        summary: 'Get eco-driving score per vehicle',
        description:
          'Returns one row per vehicle for the period: trip count, average eco score, level, component scores and totals (distance in km, duration and idle time in seconds, harsh events, fuel in liters). Level is Green (80 or more), Yellow (60-79) or Red (below 60). Users restricted to some vehicles only see those vehicles.',
        tags: ['ecodriving'],
        response: vehiclesResponses.response,
      },
      config: { responseSchemas: vehiclesResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const query = ecoQuerySchema.parse(request.query);
      const organizationId = requireOrganizationId(request);
      if (!organizationId) return reply.send({ from: query.from, to: query.to, vehicles: [] });
      const range = parseRange(query);
      if (!range)
        validationError('Invalid from/to date', [
          { field: 'from', message: 'Invalid date format', code: 'invalid_string' },
          { field: 'to', message: 'Invalid date format', code: 'invalid_string' },
        ]);

      const scope = await resolveScope(fastify, request, query);
      if ('empty' in scope) return reply.send({ from: query.from, to: query.to, vehicles: [] });

      const vehicles = await rollupVehicles(
        fastify.prisma,
        buildFilter(organizationId, range, scope.vehicleIds, query.driverIds)
      );
      return reply.send({ from: query.from, to: query.to, vehicles });
    }
  );

  fastify.get(
    '/v1/analytics/ecodriving/drivers',
    {
      schema: {
        ...requestSchemas({ query: ecoQuerySchema }),
        operationId: 'getEcoDrivingDrivers',
        summary: 'Get eco-driving score per driver',
        description:
          'Returns one row per driver for the period (trips without a driver are one row with a null driver): trip count, average eco score, level, component scores and totals. Level is Green (80 or more), Yellow (60-79) or Red (below 60). Users restricted to some vehicles only see those vehicles.',
        tags: ['ecodriving'],
        response: driversResponses.response,
      },
      config: { responseSchemas: driversResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const query = ecoQuerySchema.parse(request.query);
      const organizationId = requireOrganizationId(request);
      if (!organizationId) return reply.send({ from: query.from, to: query.to, drivers: [] });
      const range = parseRange(query);
      if (!range)
        validationError('Invalid from/to date', [
          { field: 'from', message: 'Invalid date format', code: 'invalid_string' },
          { field: 'to', message: 'Invalid date format', code: 'invalid_string' },
        ]);

      const scope = await resolveScope(fastify, request, query);
      if ('empty' in scope) return reply.send({ from: query.from, to: query.to, drivers: [] });

      const drivers = await rollupDrivers(
        fastify.prisma,
        buildFilter(organizationId, range, scope.vehicleIds, query.driverIds)
      );
      return reply.send({ from: query.from, to: query.to, drivers });
    }
  );

  fastify.get(
    '/v1/analytics/ecodriving/fleet',
    {
      schema: {
        ...requestSchemas({ query: ecoQuerySchema }),
        operationId: 'getEcoDrivingFleet',
        summary: 'Get fleet eco-driving score',
        description:
          'Returns the eco-driving rollup of all vehicles in scope for the period: trip count, average eco score, level, component scores, totals and the best and worst vehicle IDs. Level is Green (80 or more), Yellow (60-79) or Red (below 60). Users restricted to some vehicles only see those vehicles.',
        tags: ['ecodriving'],
        response: fleetResponses.response,
      },
      config: { responseSchemas: fleetResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const query = ecoQuerySchema.parse(request.query);
      const organizationId = requireOrganizationId(request);
      const emptyFleet = {
        tripCount: 0,
        avgEcoScore: null,
        level: null,
        components: { fuel: null, idling: null, harsh: null, speeding: null, rpm: null },
        totals: {
          distanceKm: 0,
          durationSec: 0,
          idleSec: 0,
          harshAccelCount: 0,
          harshBrakeCount: 0,
          harshCornerCount: 0,
          fuelConsumedLiters: null,
          fuelDistanceKm: null,
        },
        bestVehicleId: null,
        worstVehicleId: null,
      };
      if (!organizationId) return reply.send({ from: query.from, to: query.to, fleet: emptyFleet });
      const range = parseRange(query);
      if (!range)
        validationError('Invalid from/to date', [
          { field: 'from', message: 'Invalid date format', code: 'invalid_string' },
          { field: 'to', message: 'Invalid date format', code: 'invalid_string' },
        ]);

      const scope = await resolveScope(fastify, request, query);
      if ('empty' in scope) {
        return reply.send({ from: query.from, to: query.to, fleet: emptyFleet });
      }

      const fleet = await rollupFleet(
        fastify.prisma,
        buildFilter(organizationId, range, scope.vehicleIds, query.driverIds)
      );
      return reply.send({ from: query.from, to: query.to, fleet });
    }
  );
}

export default ecodrivingRoutes;
