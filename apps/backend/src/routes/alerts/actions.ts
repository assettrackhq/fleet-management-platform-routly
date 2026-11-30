import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, diffSentFields } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { assertScopeBelongsToOrg } from '../../services/alerts/actionScope.js';
import {
  createEventAction,
  deleteEventAction,
  findEventActionWithType,
  findVisibleEventType,
  listEventActions,
  updateEventAction,
} from '../../services/alerts/eventActions.js';
import { badRequest, notFound } from '../../utils/httpErrors.js';
import { auditEventType } from '../admin/event-types/audit.js';
import {
  actionBody,
  actionCreateResponses,
  actionIdParam,
  actionListQuery,
  actionListResponses,
  actionUpdateBody,
  actionUpdateResponses,
} from './actionSchemas.js';

const ID = {
  type: 'object',
  properties: { id: { type: 'string', description: 'Event action ID.' } },
  required: ['id'],
} as const;

/**
 * What an event type does when it happens: who is told, how, and how often.
 *
 * Manager-only, read included: an action names the people and webhooks an
 * incident wakes up, which an ordinary user has no business enumerating.
 * Changes are audited on the event type's own timeline.
 */
export default async function eventActionRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/event-actions',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ query: actionListQuery }),
        operationId: 'listEventActions',
        summary: 'List event actions',
        description:
          'Returns the actions of the organization, oldest first, optionally those of one event type. Requires MANAGER role or above. Not paginated.',
        tags: ['alerts'],
        response: actionListResponses.response,
      },
      config: { responseSchemas: actionListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { eventTypeId } = actionListQuery.parse(request.query);
      const data = await listEventActions(fastify, organizationId, eventTypeId);
      return reply.send({ data });
    }
  );

  fastify.post(
    '/v1/event-actions',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ body: actionBody }),
        operationId: 'createEventAction',
        summary: 'Create an event action',
        description:
          'Adds an action to an event type: which vehicles, groups or geofences it covers, what the alert says and through which channels it is delivered. Requires MANAGER role or above. Returns 404 if the event type is not visible to the organization and 400 if a referenced vehicle, group or geofence belongs to another organization.',
        tags: ['alerts'],
        response: actionCreateResponses.response,
      },
      config: { responseSchemas: actionCreateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const data = actionBody.parse(request.body);
      const eventType = await findVisibleEventType(fastify, organizationId, data.eventTypeId);
      if (!eventType) notFound('Event type not found');
      await assertScopeBelongsToOrg(fastify, organizationId, data);

      const action = await createEventAction(fastify, organizationId, data);
      auditEventType(fastify, request, AuditAction.EVENT_ACTION_CREATED, eventType, {
        before: {},
        after: { action: action.name },
      });
      return reply.status(201).send(action);
    }
  );

  fastify.patch(
    '/v1/event-actions/:id',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ body: actionUpdateBody }),
        operationId: 'updateEventAction',
        summary: 'Update an event action',
        description:
          'Partially updates an action; omitted fields are unchanged. Takes effect for new events immediately and does not alter existing alerts. The event type cannot be changed. Requires MANAGER role or above.',
        tags: ['alerts'],
        params: ID,
        response: actionUpdateResponses.response,
      },
      config: { responseSchemas: actionUpdateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = actionIdParam.parse(request.params);
      const data = actionUpdateBody.parse(request.body);
      if ('eventTypeId' in (request.body as object)) badRequest('The event type cannot be changed');

      const existing = await findEventActionWithType(fastify, organizationId, id);
      if (!existing) notFound('Event action not found');
      await assertScopeBelongsToOrg(fastify, organizationId, data);

      const { EventType, ...before } = existing;
      const action = await updateEventAction(fastify, organizationId, id, data);
      const diff = diffSentFields(before, data);
      if (diff) {
        const prefixed = (fields: Record<string, unknown>) =>
          Object.fromEntries(
            Object.entries(fields).map(([key, value]) => [`${before.name}: ${key}`, value])
          );
        auditEventType(fastify, request, AuditAction.EVENT_ACTION_UPDATED, EventType, {
          before: prefixed(diff.before),
          after: prefixed(diff.after),
        });
      }
      return reply.send(action);
    }
  );

  fastify.delete(
    '/v1/event-actions/:id',
    {
      preHandler: fastify.requireManager,
      schema: {
        operationId: 'deleteEventAction',
        summary: 'Delete an event action',
        description:
          'Permanently deletes an action. Alerts it already raised are kept but lose the link to it. Requires MANAGER role or above. Returns 204 with no content.',
        tags: ['alerts'],
        params: ID,
        response: { 204: { description: 'Event action deleted' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = actionIdParam.parse(request.params);
      const existing = await findEventActionWithType(fastify, organizationId, id);
      if (!existing) notFound('Event action not found');

      // The alerts it already raised survive it: `Alert.actionId` is SET NULL,
      // so they keep their titles and lose only their provenance.
      await deleteEventAction(fastify, id);
      auditEventType(fastify, request, AuditAction.EVENT_ACTION_DELETED, existing.EventType, {
        before: { action: existing.name },
        after: {},
      });
      return reply.status(204).send();
    }
  );
}
