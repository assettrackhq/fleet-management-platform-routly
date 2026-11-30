import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { advanceAlertStatus, listAlertsPage } from '../../services/alerts/store.js';
import { notFound } from '../../utils/httpErrors.js';
import { alertListResponses, alertUpdateResponses } from './responses.js';
import { alertIdParam, alertListQuery, alertListQuerystring, alertUpdateBody } from './schemas.js';

/**
 * The alerts panel: what is currently wrong across the fleet, and what somebody
 * has already picked up.
 *
 * Distinct from `/v1/notifications`, which is one user's inbox. An alert is the
 * incident — acknowledging it acknowledges it for everyone looking at the same
 * panel, which is the only reading that works for two dispatchers on one fleet.
 */
export default async function alertListRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/alerts',
    {
      schema: {
        operationId: 'listAlerts',
        summary: 'List alerts',
        description:
          'Returns alerts (incidents raised by event actions) newest first, in keyset pages (default 50, max 200 per page): pass the nextCursor of the response as cursor for the next page; nextCursor is null on the last. Includes per-status counts and severity/type facets. Users with vehicle grants see only their vehicles.',
        tags: ['alerts'],
        querystring: alertListQuerystring,
        response: alertListResponses.response,
      },
      config: { responseSchemas: alertListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const query = alertListQuery.parse(request.query);

      const { alerts, nextCursor, counts, severities, types, acknowledgerNames } =
        await listAlertsPage(fastify, request, organizationId, query);

      return reply.send({
        nextCursor,
        data: alerts.map((alert) => ({
          ...alert,
          acknowledgedByName: alert.acknowledgedBy
            ? (acknowledgerNames.get(alert.acknowledgedBy) ?? null)
            : null,
        })),
        counts: Object.fromEntries(counts.map((row) => [row.status, row._count])),
        // What the filter menus offer: only values this list can actually hold.
        facets: {
          severity: Object.fromEntries(severities.map((row) => [row.severity, row._count])),
          type: Object.fromEntries(types.map((row) => [row.type, row._count])),
        },
      });
    }
  );

  fastify.patch(
    '/v1/alerts/:id',
    {
      schema: {
        ...requestSchemas({ body: alertUpdateBody }),
        operationId: 'updateAlertStatus',
        summary: 'Acknowledge or resolve an alert',
        description:
          "Moves an alert forward to ACKNOWLEDGED or RESOLVED for everyone on the fleet, recording the calling user and time. Status cannot go backwards. Resolving an unacknowledged alert also records the caller as acknowledger. Returns 404 if the alert is outside the caller's vehicle access.",
        tags: ['alerts'],
        params: {
          type: 'object',
          properties: { id: { type: 'string', description: 'Alert ID.' } },
          required: ['id'],
        },
        response: alertUpdateResponses.response,
      },
      config: { responseSchemas: alertUpdateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = alertIdParam.parse(request.params);
      const { status } = alertUpdateBody.parse(request.body);

      const updated = await advanceAlertStatus(fastify, request, organizationId, id, status);
      if (!updated) notFound('Alert not found');

      return reply.send(updated);
    }
  );
}
