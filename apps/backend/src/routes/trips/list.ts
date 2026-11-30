import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { resolveDrivingOptions } from '../../services/driving/options.js';
import { scoreTripPage } from '../../services/driving/tripScore.js';
import { sensorStatistics } from '../../services/sensors/statistics/index.js';
import { countTripNotes, listTripPage } from '../../services/trips/list.js';
import { TRIP_LIST_SORTS, tripSort, tripSortPresent } from './listSort.js';
import { tripListWhere } from './listWhere.js';
import { tripListResponses } from './responses.js';
import { tripsQuerySchema } from './schemas.js';

/**
 * Trip list route
 */
export async function listRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/trips - List trips with filters, in keyset pages
   */
  fastify.get(
    '/v1/trips',
    {
      schema: {
        // The document describes the Zod the handler parses — `withDrivingScore`
        // included — while the JSON schema below keeps validating as it always has.
        ...requestSchemas({ query: tripsQuerySchema }),
        operationId: 'listTrips',
        summary: 'List trips',
        description:
          "Lists trips, newest first unless `sort` says otherwise, with optional vehicle, group (sub-groups included), driver, type, start-time and minimum-distance filters. Read in pages of `limit` (default 25, max 100): the response has `data` and `nextCursor`, null on the last page; pass `nextCursor` back as `cursor` with the same filters and `sort`/`dir` for the next page. Page 50 costs what page 1 does. `sort` is one of startTime, endTime, distance, duration or maxSpeed. Users restricted to some vehicles only see trips of those vehicles. Pass `withDrivingScore=true` to include each trip's Driving Score.",
        tags: ['trips'],
        querystring: {
          type: 'object',
          properties: {
            limit: { type: 'number', default: 25 },
            cursor: { type: 'string', description: 'Opaque nextCursor from the preceding page' },
            vehicleId: { type: 'string', description: 'Single vehicle ID' },
            vehicleIds: { type: 'string', description: 'Comma-separated vehicle IDs' },
            groupId: { type: 'string', description: 'Group ID, sub-groups included' },
            driverId: { type: 'string' },
            tripType: { type: 'string', description: 'Single trip type' },
            tripTypes: { type: 'string', description: 'Comma-separated trip types' },
            from: { type: 'string', format: 'date-time' },
            to: { type: 'string', format: 'date-time' },
            minDistance: { type: 'number', description: 'Minimum distance in km' },
            sort: { type: 'string', enum: [...TRIP_LIST_SORTS] },
            dir: { type: 'string', enum: ['asc', 'desc'] },
            sensorStats: { type: 'string', description: 'Comma-separated sensor statistics' },
          },
        },
        response: tripListResponses.response,
      },
      config: { responseSchemas: tripListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const query = tripsQuerySchema.parse(request.query);
      const { limit, cursor, sort, dir } = query;
      const organizationId = requireOrganizationId(request);

      const where = await tripListWhere(fastify, request, organizationId, query);
      if (where === null) {
        return reply.send({ data: [], nextCursor: null });
      }

      const order = tripSort(sort, dir);
      const { trips, nextCursor } = await listTripPage(fastify.prisma, where, order, {
        limit,
        cursor,
        extra: tripSortPresent(order),
      });

      const noteCounts = await countTripNotes(
        fastify.prisma,
        organizationId,
        trips.map((t) => t.id)
      );

      // Explicitly convert dates to ISO strings for consistent serialization
      let scores = new Map<
        string,
        { violations: number; cost: number; score: number | null; level: string | null }
      >();
      if (query.withDrivingScore && organizationId) {
        const { opts, defaultCriteria } = await resolveDrivingOptions(
          fastify.prisma,
          organizationId
        );
        scores = await scoreTripPage(
          fastify.prisma,
          trips.map((trip) => ({
            id: trip.id,
            vehicleId: trip.vehicleId,
            startTime: trip.startTime,
            endTime: trip.endTime,
            distanceKm: trip.distance,
            durationSec: trip.duration,
          })),
          defaultCriteria,
          opts
        );
      }
      // The page's trips only, already scoped to the caller's vehicles above.
      const sensorStats = query.sensorStats?.length
        ? await sensorStatistics(
            fastify,
            trips.map((trip) => ({
              id: trip.id,
              vehicleId: trip.vehicleId,
              from: trip.startTime,
              to: trip.endTime,
            })),
            query.sensorStats
          )
        : null;
      const data = trips.map((trip) => ({
        id: trip.id,
        vehicleId: trip.vehicleId,
        vehicleName: trip.Vehicle?.name,
        vehiclePlateNumber: trip.Vehicle?.plateNumber,
        vehicle: trip.Vehicle,
        driverId: trip.driverId,
        driverName: trip.Driver?.name,
        driver: trip.Driver,
        startTime: trip.startTime.toISOString(),
        endTime: trip.endTime.toISOString(),
        distance: trip.distance,
        duration: trip.duration,
        maxSpeed: trip.maxSpeed,
        avgSpeed: trip.avgSpeed,
        fuelUsed: trip.fuelUsed,
        startAddress: trip.startAddress,
        endAddress: trip.endAddress,
        tripType: trip.tripType,
        tripCategory: trip.tripCategory,
        tags: trip.tags,
        expenseCount: trip._count.TripExpense,
        notesCount: noteCounts.get(trip.id) ?? 0,
        createdAt: trip.createdAt.toISOString(),
        ...(query.withDrivingScore
          ? {
              drivingScore: (() => {
                const s = scores.get(trip.id);
                return s
                  ? { violations: s.violations, cost: s.cost, score: s.score, level: s.level }
                  : null;
              })(),
            }
          : {}),
        ...(sensorStats ? { sensorStats: sensorStats.get(trip.id) ?? {} } : {}),
      }));

      return reply.send({ data, nextCursor });
    }
  );
}
