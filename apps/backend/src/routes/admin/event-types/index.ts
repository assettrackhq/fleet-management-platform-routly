import type { FastifyInstance } from 'fastify';
import { requestSchemas } from '../../../lib/openapi/request.js';
import {
  createEventType,
  deleteEventType,
  getEventTypeBySlug,
  listEventTypes,
  resetEventTypeDisplay,
  updateEventType,
} from './handlers.js';
import {
  eventTypeCreateResponses,
  eventTypeDetailResponses,
  eventTypeListResponses,
  eventTypeUpdateResponses,
} from './responses.js';
import {
  createEventTypeSchema,
  eventTypeIdParam,
  eventTypeSlugParam,
  listQuerySchema,
  updateEventTypeSchema,
} from './schemas.js';

export { eventTypeItemSchema } from './responses.js';

/**
 * Event Types Admin API routes
 */
export default async function eventTypesRoutes(fastify: FastifyInstance) {
  const { requireAdmin } = fastify;
  /**
   * GET /v1/admin/event-types
   * List all event types with optional filtering
   */
  fastify.get(
    '/v1/admin/event-types',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ query: listQuerySchema }),
        // Validated by Ajv before this route documented its Zod; kept so the
        // request is accepted exactly as before.
        querystring: {
          type: 'object',
          properties: {
            domain: { type: 'string' },
            isActive: { type: 'boolean' },
            triggerType: { type: 'string' },
          },
        },
        operationId: 'listAdminEventTypes',
        summary: 'List event types',
        description:
          "Returns the system event types and the organization's own custom ones, ordered by domain and name. Optional filters by domain, active flag and trigger type. Requires ADMIN role or higher.",
        tags: ['admin', 'event-types'],
        response: eventTypeListResponses.response,
      },
      config: { responseSchemas: eventTypeListResponses.check },
    },
    (request, reply) => listEventTypes(fastify, request, reply)
  );

  /**
   * GET /v1/admin/event-types/:slug
   * Get event type by slug
   */
  fastify.get(
    '/v1/admin/event-types/:slug',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ params: eventTypeSlugParam }),
        operationId: 'getAdminEventType',
        summary: 'Get an event type by slug',
        description:
          'Returns one event type configuration, looked up by slug. Responds 404 when the slug is unknown. Requires ADMIN role or higher.',
        tags: ['admin', 'event-types'],
        params: {
          type: 'object',
          properties: { slug: { type: 'string' } },
          required: ['slug'],
        },
        response: eventTypeDetailResponses.response,
      },
      config: { responseSchemas: eventTypeDetailResponses.check },
    },
    (request, reply) => getEventTypeBySlug(fastify, request, reply)
  );

  /**
   * POST /v1/admin/event-types
   * Create a new event type
   */
  fastify.post(
    '/v1/admin/event-types',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ body: createEventTypeSchema }),
        operationId: 'createAdminEventType',
        summary: 'Create an event type',
        description:
          "Creates a custom event type with its trigger and output configuration. The slug must be unique and must not collide with a built-in event type. The type belongs to the caller's organization and is invisible to the others. Requires ADMIN role or higher.",
        tags: ['admin', 'event-types'],
        response: eventTypeCreateResponses.response,
      },
      config: { responseSchemas: eventTypeCreateResponses.check },
    },
    (request, reply) => createEventType(fastify, request, reply)
  );

  /**
   * PATCH /v1/admin/event-types/:id
   * Update an event type
   */
  fastify.patch(
    '/v1/admin/event-types/:id',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ params: eventTypeIdParam, body: updateEventTypeSchema }),
        operationId: 'updateAdminEventType',
        summary: 'Update an event type',
        description:
          "Changes the supplied fields of an event type. A system event type is shared by every organization: SUPER_ADMIN edits its global default (never its slug or trigger), while an ADMIN may send only `displayConfig`, which becomes the organization's own display of it (`null` drops it). Requires ADMIN role or higher.",
        tags: ['admin', 'event-types'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: eventTypeUpdateResponses.response,
      },
      config: { responseSchemas: eventTypeUpdateResponses.check },
    },
    (request, reply) => updateEventType(fastify, request, reply)
  );

  /**
   * DELETE /v1/admin/event-types/:id/display-override
   * Reset this organization's display of a system type to the default
   */
  fastify.delete(
    '/v1/admin/event-types/:id/display-override',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ params: eventTypeIdParam }),
        operationId: 'resetAdminEventTypeDisplay',
        summary: "Reset an event type's display to the default",
        description:
          "Removes the organization's display override of a system event type, so the global default shows again, and returns the event type as the organization now sees it. A no-op when there is no override. Requires ADMIN role or higher.",
        tags: ['admin', 'event-types'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: eventTypeUpdateResponses.response,
      },
      config: { responseSchemas: eventTypeUpdateResponses.check },
    },
    (request, reply) => resetEventTypeDisplay(fastify, request, reply)
  );

  /**
   * DELETE /v1/admin/event-types/:id
   * Delete an event type
   */
  fastify.delete(
    '/v1/admin/event-types/:id',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ params: eventTypeIdParam }),
        operationId: 'deleteAdminEventType',
        summary: 'Delete an event type',
        description:
          'Permanently removes a custom event type. System event types cannot be deleted and respond 403. Requires ADMIN role or higher.',
        tags: ['admin', 'event-types'],
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        response: { 204: { description: 'Event type deleted' } },
      },
    },
    (request, reply) => deleteEventType(fastify, request, reply)
  );
}
