import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessVehicle, resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import {
  findTripForGeocoding,
  findTripsMissingAddresses,
  saveTripAddresses,
} from '../../services/trips/geocode.js';
import { notFound, serviceUnavailable } from '../../utils/httpErrors.js';
import { geocodeBatchResponses, tripGeocodeResponses } from './responses.js';
import { geocodeBatchSchema, tripIdParam } from './schemas.js';

/**
 * Trip geocoding routes
 */
export async function geocodeRoutes(fastify: FastifyInstance) {
  /**
   * POST /v1/trips/:id/geocode - Geocode a single trip's addresses
   */
  fastify.post(
    '/v1/trips/:id/geocode',
    {
      schema: {
        ...requestSchemas({ params: tripIdParam }),
        operationId: 'geocodeTrip',
        summary: 'Geocode trip start and end addresses',
        description:
          'Reverse-geocodes the start and end coordinates of one trip and stores the addresses that are still empty. Existing addresses are never overwritten. Calls the external geocoding provider (rate-limited); responds 503 when geocoding is disabled and 404 if the trip is not accessible.',
        tags: ['trips'],
        params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
        response: tripGeocodeResponses.response,
      },
      config: { responseSchemas: tripGeocodeResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (!fastify.geocoding?.isEnabled()) {
        serviceUnavailable('Geocoding service is disabled');
      }

      const { id } = tripIdParam.parse(request.params);
      const organizationId = requireOrganizationId(request);

      const trip = await findTripForGeocoding(fastify.prisma, id, organizationId);

      if (!trip || !(await canAccessVehicle(fastify, request, trip.vehicleId))) {
        notFound('Trip not found');
      }

      const updates: { startAddress?: string; endAddress?: string } = {};

      if (trip.startLat !== null && trip.startLon !== null && !trip.startAddress) {
        const startAddress = await fastify.geocoding.reverseGeocodeWithRateLimit(
          trip.startLat,
          trip.startLon
        );
        if (startAddress) updates.startAddress = startAddress;
      }

      if (trip.endLat !== null && trip.endLon !== null && !trip.endAddress) {
        const endAddress = await fastify.geocoding.reverseGeocodeWithRateLimit(
          trip.endLat,
          trip.endLon
        );
        if (endAddress) updates.endAddress = endAddress;
      }

      if (Object.keys(updates).length > 0) {
        await saveTripAddresses(fastify.prisma, id, updates);
      }

      return reply.send({ success: true, updated: Object.keys(updates).length > 0, ...updates });
    }
  );

  /**
   * POST /v1/trips/geocode-batch - Geocode multiple trips without addresses
   */
  fastify.post(
    '/v1/trips/geocode-batch',
    {
      schema: {
        ...requestSchemas({ body: geocodeBatchSchema }),
        operationId: 'geocodeTripsBatch',
        summary: 'Geocode many trips at once',
        description:
          'Reverse-geocodes trips that lack a start or end address, newest first, either the given `tripIds` or any such trips, up to `limit` (default 50, max 100) per call. Stores the addresses and returns how many trips were processed and updated. Slow because the geocoding provider is rate-limited; responds 503 when geocoding is disabled.',
        tags: ['trips'],
        response: geocodeBatchResponses.response,
      },
      config: { responseSchemas: geocodeBatchResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (!fastify.geocoding?.isEnabled()) {
        serviceUnavailable('Geocoding service is disabled');
      }

      const { tripIds, limit } = geocodeBatchSchema.parse(request.body || {});
      const organizationId = requireOrganizationId(request);

      // RBAC: restrict to trips for the caller's accessible vehicle set.
      const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
      if (accessibleIds !== null && accessibleIds.length === 0) {
        return reply.send({ success: true, processed: 0, geocoded: 0, results: [] });
      }

      const trips = await findTripsMissingAddresses(fastify.prisma, {
        organizationId,
        tripIds,
        accessibleIds,
        limit,
      });

      let geocoded = 0;
      const results: { id: string; startAddress?: string; endAddress?: string }[] = [];

      for (const trip of trips) {
        const updates: { startAddress?: string; endAddress?: string } = {};

        if (trip.startLat !== null && trip.startLon !== null && !trip.startAddress) {
          const startAddress = await fastify.geocoding.reverseGeocodeWithRateLimit(
            trip.startLat,
            trip.startLon
          );
          if (startAddress) updates.startAddress = startAddress;
        }

        if (trip.endLat !== null && trip.endLon !== null && !trip.endAddress) {
          const endAddress = await fastify.geocoding.reverseGeocodeWithRateLimit(
            trip.endLat,
            trip.endLon
          );
          if (endAddress) updates.endAddress = endAddress;
        }

        if (Object.keys(updates).length > 0) {
          await saveTripAddresses(fastify.prisma, trip.id, updates);
          geocoded++;
          results.push({ id: trip.id, ...updates });
        }
      }

      return reply.send({
        success: true,
        processed: trips.length,
        geocoded,
        results,
      });
    }
  );
}
