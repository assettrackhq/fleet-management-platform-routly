import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { reimbursementFor, sumMoney, toMoneyNumber } from '../../lib/money.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { resolveIdentWindows } from '../../services/devices/identWindows.js';
import { PlaceNameService } from '../../services/places/PlaceNameService.js';
import { sensorStatistics } from '../../services/sensors/statistics/index.js';
import { withTripId } from '../../services/trips/expenses.js';
import { findTripDetail } from '../../services/trips/lookup.js';
import { notFound } from '../../utils/httpErrors.js';
import { tripDetailResponses } from './responses.js';
import { tripDetailQuerySchema, tripIdParam } from './schemas.js';

/**
 * Trip detail route
 */
export async function detailRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/trips/:id - Get trip detail with track points
   */
  fastify.get(
    '/v1/trips/:id',
    {
      schema: {
        ...requestSchemas({ params: tripIdParam, query: tripDetailQuerySchema }),
        operationId: 'getTrip',
        summary: 'Get trip with track and expenses',
        description:
          'Returns one trip with its GPS track (up to 5000 sampled points), expenses, totals, reimbursement and resolved start/end place names. Pass `sensorStats` to add the same sensor statistics the trip list answers, over this trip. Responds 404 if the trip is in another organization or on a vehicle the caller cannot access.',
        tags: ['trips'],
        params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
        querystring: {
          type: 'object',
          properties: {
            sensorStats: { type: 'string', description: 'Comma-separated sensor statistics' },
          },
        },
        response: tripDetailResponses.response,
      },
      config: { responseSchemas: tripDetailResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = tripIdParam.parse(request.params);
      const query = tripDetailQuerySchema.parse(request.query);

      // Tenant scope: the trip must belong to the caller's org (via its vehicle).
      const trip = await findTripDetail(fastify.prisma, id, organizationId);

      if (!trip) {
        notFound('Trip not found');
      }

      // RBAC: grant-restricted USERs may only access trips for accessible vehicles.
      if (!(await canAccessVehicle(fastify, request, trip.vehicleId))) {
        notFound('Trip not found');
      }

      // The track comes from whichever tracker was in the vehicle during the
      // trip, by ident (IMEI), not the one it has today.
      const track: { timestamp: string; lat: number; lon: number; speed: number }[] = [];
      for (const w of await resolveIdentWindows(
        fastify.prisma,
        trip.vehicleId,
        trip.startTime,
        trip.endTime
      )) {
        track.push(
          ...(await fastify.telemetry.getTrackByIdent(w.ident, w.from, w.to, {
            limit: 5000 - track.length,
            sampling: true,
          }))
        );
        if (track.length >= 5000) break;
      }

      const totalExpenses = sumMoney(trip.TripExpense.map((e) => e.amount));

      // A trip that began at the depot should say so. The stored addresses are
      // what the geocoder made of the coordinates; a geofence name is what the
      // fleet calls the same spot, and it wins where there is one.
      const [startPlace, endPlace] = organizationId
        ? await new PlaceNameService(fastify).resolveMany(organizationId, [
            trip.startLat !== null && trip.startLon !== null
              ? { lat: trip.startLat, lon: trip.startLon }
              : null,
            trip.endLat !== null && trip.endLon !== null
              ? { lat: trip.endLat, lon: trip.endLon }
              : null,
          ])
        : [null, null];

      // Read only after the grant check above, as the list reads only its granted page.
      const sensorStats = query.sensorStats?.length
        ? await sensorStatistics(
            fastify,
            [{ id: trip.id, vehicleId: trip.vehicleId, from: trip.startTime, to: trip.endTime }],
            query.sensorStats
          )
        : null;

      // Transform Prisma relation names to camelCase for frontend consistency
      return reply.send({
        id: trip.id,
        vehicleId: trip.vehicleId,
        driverId: trip.driverId,
        startTime: trip.startTime.toISOString(),
        endTime: trip.endTime.toISOString(),
        distance: trip.distance,
        duration: trip.duration,
        maxSpeed: trip.maxSpeed,
        avgSpeed: trip.avgSpeed,
        startLat: trip.startLat,
        startLon: trip.startLon,
        endLat: trip.endLat,
        endLon: trip.endLon,
        startAddress: trip.startAddress,
        endAddress: trip.endAddress,
        startPlace,
        endPlace,
        tripType: trip.tripType,
        tripCategory: trip.tripCategory,
        tags: trip.tags,
        customerId: trip.customerId,
        projectId: trip.projectId,
        mileageRate: trip.mileageRate === null ? null : toMoneyNumber(trip.mileageRate),
        vehicle: trip.Vehicle,
        driver: trip.Driver,
        expenses: trip.TripExpense.map((expense) => ({
          ...withTripId(expense),
          amount: toMoneyNumber(expense.amount),
        })),
        track,
        totalExpenses,
        reimbursement: reimbursementFor(trip.distance, trip.mileageRate),
        createdAt: trip.createdAt.toISOString(),
        updatedAt: trip.updatedAt.toISOString(),
        ...(sensorStats ? { sensorStats: sensorStats.get(trip.id) ?? {} } : {}),
      });
    }
  );
}
