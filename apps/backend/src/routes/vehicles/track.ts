import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { resolveIdentWindows } from '../../services/devices/identWindows.js';
import { findTrackVehicle } from '../../services/vehicles/lookup.js';
import { badRequest, notFound } from '../../utils/httpErrors.js';
import { MAX_TRACK_RANGE_MS } from './helpers.js';
import { vehicleTrackResponses } from './responses.js';
import { trackQuerySchema, vehicleIdParam } from './schemas.js';

/**
 * Vehicle track/positions routes
 */
async function trackRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/vehicles/:id/track
   * Get vehicle track (GPS points) for a time range
   */
  fastify.get(
    '/v1/vehicles/:id/track',
    {
      schema: {
        ...requestSchemas({ query: trackQuerySchema }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        querystring: {
          type: 'object',
          properties: {
            from: { type: 'string', format: 'date-time' },
            to: { type: 'string', format: 'date-time' },
            limit: { type: 'number', default: 5000, minimum: 100, maximum: 50000 },
            sampling: { type: 'boolean', default: true },
          },
          required: ['from', 'to'],
        },
        operationId: 'getVehicleTrack',
        summary: 'Get vehicle GPS track',
        description:
          'Returns GPS points for one vehicle between from and to (ISO 8601 UTC), oldest first, with a count and a limited flag that is true when the point cap was hit. The range must be at most 31 days and from must be before to. Returns an empty track with a message if the vehicle has no device ident. Users restricted to specific vehicles get 404 for vehicles outside their grant.',
        tags: ['vehicles'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Vehicle ID (UUID), as returned by listVehicles.' },
          },
          required: ['id'],
        },
        response: vehicleTrackResponses.response,
      },
      config: { responseSchemas: vehicleTrackResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = vehicleIdParam.parse(request.params);
      const query = trackQuerySchema.parse(request.query);

      const from = new Date(query.from);
      const to = new Date(query.to);

      if (from >= to) {
        badRequest('"from" must be before "to"');
      }

      const rangeMs = to.getTime() - from.getTime();
      if (rangeMs > MAX_TRACK_RANGE_MS) {
        badRequest(
          `Time range exceeds maximum of 31 days (requested: ${Math.ceil(rangeMs / (24 * 60 * 60 * 1000))} days)`
        );
      }

      const vehicle = await findTrackVehicle(fastify, id);

      if (!vehicle || (organizationId && vehicle.organizationId !== organizationId)) {
        notFound('Vehicle not found');
      }

      // RBAC: grant-restricted USERs may only access their accessible vehicles.
      if (!(await canAccessVehicle(fastify, request, id))) {
        notFound('Vehicle not found');
      }

      // The tracker that fed the vehicle at each moment, not the one it has
      // now: a swap mid-range draws each side from its own ident.
      const windows = await resolveIdentWindows(fastify.prisma, id, from, to);
      if (windows.length === 0) {
        return reply.send({
          vehicleId: id,
          from: from.toISOString(),
          to: to.toISOString(),
          points: [],
          count: 0,
          limited: false,
          message: 'No ident (IMEI) associated with this vehicle',
        });
      }

      const track: Awaited<ReturnType<typeof fastify.telemetry.getTrackByIdent>> = [];
      for (const w of windows) {
        const part = await fastify.telemetry.getTrackByIdent(w.ident, w.from, w.to, {
          limit: query.limit - track.length,
          sampling: query.sampling,
        });
        track.push(...part);
        if (track.length >= query.limit) break;
      }

      return reply.send({
        vehicleId: id,
        from: from.toISOString(),
        to: to.toISOString(),
        points: track,
        count: track.length,
        limited: track.length >= query.limit,
      });
    }
  );
}

export default trackRoutes;
