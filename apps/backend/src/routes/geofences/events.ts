import { GeofenceEventsQuerySchema, GeofenceVisitsQuerySchema } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { canAccessGeofence } from '../../services/geofences/access.js';
import { geofenceVisitEvents, listGeofenceEvents } from '../../services/geofences/events.js';
import { findGeofence } from '../../services/geofences/store.js';
import { notFound } from '../../utils/httpErrors.js';
import { geofenceDocs } from './docs.js';
import { pairEventsIntoVisits } from './helpers.js';
import { geofenceEventsResponses, geofenceVisitsResponses } from './responses.js';
import { geofenceEventsQueryDoc, geofenceIdParam, geofenceVisitsQueryDoc } from './schemas.js';

/**
 * Geofence events and visits routes
 */
async function eventsRoutes(fastify: FastifyInstance) {
  /**
   * GET /v1/geofences/:id/events
   * Get events for a geofence
   */
  fastify.get(
    '/v1/geofences/:id/events',
    {
      schema: {
        ...requestSchemas({ query: geofenceEventsQueryDoc, params: geofenceIdParam }),
        ...geofenceDocs.events,
        tags: ['geofences'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: geofenceEventsResponses.response,
      },
      config: { responseSchemas: geofenceEventsResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = geofenceIdParam.parse(request.params);
      const query = GeofenceEventsQuerySchema.parse(request.query);
      const { page, limit } = query;

      const geofence = await findGeofence(fastify, id);
      if (!geofence || (organizationId && geofence.organizationId !== organizationId)) {
        notFound('Geofence not found');
      }

      // RBAC: gate the geofence; its events are scoped to accessible vehicles.
      if (!(await canAccessGeofence(fastify, request, geofence))) {
        notFound('Geofence not found');
      }

      const { events, total } = await listGeofenceEvents(fastify, request, id, query);

      const data = events.map((e) => ({
        id: e.id,
        geofenceId: e.geofenceId,
        vehicleId: e.vehicleId,
        vehicle: e.Vehicle,
        eventType: e.eventType,
        timestamp: e.timestamp.toISOString(),
        lat: e.lat,
        lon: e.lon,
        speed: e.speed,
        dwellMinutes: e.dwellMinutes,
        createdAt: e.createdAt.toISOString(),
      }));

      return reply.send({
        data,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      });
    }
  );

  /**
   * GET /v1/geofences/:id/visits
   * Get visit report (paired enter/exit events)
   */
  fastify.get(
    '/v1/geofences/:id/visits',
    {
      schema: {
        ...requestSchemas({ query: geofenceVisitsQueryDoc, params: geofenceIdParam }),
        ...geofenceDocs.visits,
        tags: ['geofences'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: geofenceVisitsResponses.response,
      },
      config: { responseSchemas: geofenceVisitsResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = geofenceIdParam.parse(request.params);
      const query = GeofenceVisitsQuerySchema.parse(request.query);
      const { from, to, limit } = query;

      const geofence = await findGeofence(fastify, id);
      if (!geofence || (organizationId && geofence.organizationId !== organizationId)) {
        notFound('Geofence not found');
      }

      // RBAC: gate the geofence; its visits are scoped to accessible vehicles.
      if (!(await canAccessGeofence(fastify, request, geofence))) {
        notFound('Geofence not found');
      }

      const { events, totalEvents } = await geofenceVisitEvents(fastify, request, id, query);
      const limited = totalEvents > limit;

      // Pair enter/exit events into visits
      const visits = pairEventsIntoVisits(events);

      return reply.send({
        geofenceId: id,
        geofenceName: geofence.name,
        from: from.toISOString(),
        to: to.toISOString(),
        visits,
        totalVisits: visits.length,
        totalEvents,
        limited,
      });
    }
  );
}

export default eventsRoutes;
