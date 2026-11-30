import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { isManagerOrAbove, requireOrganizationId } from '../../plugins/tenant.js';
import { statsByVehicle } from '../../services/devices/windowedStats.js';
import { withFuelConsumed } from '../../services/fuel/consumption.js';
import { vehicleCreatedBy } from '../../services/vehicles/createdBy.js';
import { findVehicleDetail, recentVehicleEvents } from '../../services/vehicles/detail.js';
import {
  createEmptyAggregate,
  getEventAggregates,
} from '../../services/vehicles/eventAggregates.js';
import { notFound } from '../../utils/httpErrors.js';
import { vehicleDevice } from './deviceInfo.js';
import { resolveDayRange } from './helpers.js';
import { vehicleDetailResponses } from './responses.js';
import { vehicleIdParam } from './schemas.js';

/**
 * Get vehicle by ID route
 */
async function getByIdRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/vehicles/:id
   * Get vehicle by ID with detailed info
   */
  fastify.get(
    '/v1/vehicles/:id',
    {
      schema: {
        operationId: 'getVehicle',
        summary: 'Get a vehicle',
        description:
          "Returns one vehicle with its driver, group, last known position, today's stats (distance, trips, speed, idle minutes, fuel) and its tracker (`device`: type, protocol, and the SIM phone number for MANAGER and above), and who created it. The tracker's own record, properties and secrets are at listDevices / getDevice. Returns 404 if the vehicle does not exist in the organization or is outside the caller's grant.",
        tags: ['vehicles'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Vehicle ID (UUID), as returned by listVehicles.' },
          },
          required: ['id'],
        },
        response: vehicleDetailResponses.response,
      },
      config: { responseSchemas: vehicleDetailResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = vehicleIdParam.parse(request.params);
      const { start, endExclusive, endInclusive } = resolveDayRange();

      const vehicle = await findVehicleDetail(fastify, id);

      if (!vehicle || (organizationId && vehicle.organizationId !== organizationId)) {
        notFound('Vehicle not found');
      }

      // RBAC: grant-restricted USERs may only access their accessible vehicles.
      if (!(await canAccessVehicle(fastify, request, id))) {
        notFound('Vehicle not found');
      }

      let position = null;
      let stats = null;

      if (vehicle.ident) {
        position = await fastify.telemetry.getLatestPositionByIdent(vehicle.ident);
      }
      const measured = await statsByVehicle(
        fastify.prisma,
        fastify.telemetry,
        [id],
        start,
        endInclusive
      );
      stats = measured.has(id)
        ? ((await withFuelConsumed(fastify.prisma, measured, start, endInclusive)).get(id) ?? null)
        : null;

      const eventAggregates = await getEventAggregates(fastify, [id], start, endExclusive);
      const eventStats = eventAggregates.get(id) ?? createEmptyAggregate();

      const fuelUsed =
        stats?.fuel_consumed && stats.fuel_consumed > 0
          ? Math.round(stats.fuel_consumed * 10) / 10
          : stats && stats.first_fuel > 0 && stats.last_fuel > 0
            ? Math.max(0, Math.round((stats.first_fuel - stats.last_fuel) * 10) / 10)
            : 0;

      const todayStats = {
        distance: eventStats.distance,
        maxSpeed: stats ? stats.max_speed : 0,
        avgSpeed: stats ? Math.round(stats.avg_speed * 10) / 10 : 0,
        points: stats ? stats.points : 0,
        trips: eventStats.trips,
        speedingCount: eventStats.speedingCount,
        harshCount: eventStats.harshCount,
        idleMinutes: eventStats.idleMinutes,
        fuelUsed,
      };

      const recentEvents = await recentVehicleEvents(fastify, id);

      // Taken off rather than spread: the row carries the SIM number, which the
      // response gives to managers only.
      const { device, ...row } = vehicle;

      return reply.send({
        ...row,
        lastPosition: position
          ? {
              lat: position.lat,
              lon: position.lon,
              speed: position.speed,
              course: position.course,
              timestamp: position.timestamp,
              ignition: vehicle.assetClass === 'UNPOWERED' ? null : position.ignition === 1,
              // An empty tank is a reading; only an absent measurement is unknown.
              fuelLevel: position.fuel_level ?? null,
              mileage: position.mileage,
            }
          : null,
        todayStats,
        recentEvents,
        device: vehicleDevice(device, isManagerOrAbove(request)),
        createdBy: await vehicleCreatedBy(fastify, organizationId, id),
      });
    }
  );
}

export default getByIdRoutes;
