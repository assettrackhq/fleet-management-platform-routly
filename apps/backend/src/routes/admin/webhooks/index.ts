import type { FastifyInstance } from 'fastify';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { WebhookSubscriptionService } from '../../../services/webhooks/index.js';
import {
  createWebhook,
  deleteWebhook,
  getWebhook,
  listWebhookDeliveries,
  listWebhooks,
  updateWebhook,
} from './handlers.js';
import { testWebhook } from './ping.js';
import {
  webhookCreateResponses,
  webhookDeliveriesResponses,
  webhookDetailResponses,
  webhookListResponses,
  webhookTestResponses,
  webhookUpdateResponses,
} from './responses.js';
import {
  createBody,
  deliveriesQuery,
  deliveriesQuerystring,
  idParam,
  updateBody,
} from './schemas.js';

/**
 * Outbound webhook subscription administration.
 *
 * All routes require ADMIN (or higher) and are strictly scoped to the
 * caller's organizationId — an admin of org A can never see or mutate
 * org B's subscriptions. The signing secret is never returned in full (masked
 * to its last 4 chars); it can be rotated via PATCH { rotateSecret: true }.
 */

export default async function adminWebhookRoutes(fastify: FastifyInstance) {
  const { requireAdmin } = fastify;
  const service = new WebhookSubscriptionService(fastify.prisma);

  // GET /v1/admin/webhooks — list org subscriptions (secret masked)
  fastify.get(
    '/v1/admin/webhooks',
    {
      preHandler: [requireAdmin],
      schema: {
        operationId: 'listWebhooks',
        summary: 'List webhook subscriptions',
        description:
          "Returns the organization's outbound webhook subscriptions with signing secrets masked. Requires ADMIN role or higher.",
        tags: ['admin', 'webhook'],
        response: webhookListResponses.response,
      },
      config: { responseSchemas: webhookListResponses.check },
    },
    (request, reply) => listWebhooks(service, request, reply)
  );

  // POST /v1/admin/webhooks — create a subscription (secret generated if absent)
  fastify.post(
    '/v1/admin/webhooks',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ body: createBody }),
        operationId: 'createWebhook',
        summary: 'Create a webhook subscription',
        description:
          'Registers an endpoint to receive event notifications. The signing secret is generated if omitted and returned in full only in this response. Requires ADMIN role or higher.',
        tags: ['admin', 'webhook'],
        response: webhookCreateResponses.response,
      },
      config: { responseSchemas: webhookCreateResponses.check },
    },
    (request, reply) => createWebhook(service, request, reply)
  );

  // GET /v1/admin/webhooks/:id — fetch one (secret masked)
  fastify.get(
    '/v1/admin/webhooks/:id',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ params: idParam }),
        operationId: 'getWebhook',
        summary: 'Get a webhook subscription',
        description:
          'Returns one subscription with its secret masked. Requires ADMIN role or higher.',
        tags: ['admin', 'webhook'],
        response: webhookDetailResponses.response,
      },
      config: { responseSchemas: webhookDetailResponses.check },
    },
    (request, reply) => getWebhook(service, request, reply)
  );

  // PATCH /v1/admin/webhooks/:id — update (and optionally rotate the secret)
  fastify.patch(
    '/v1/admin/webhooks/:id',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ params: idParam, body: updateBody }),
        operationId: 'updateWebhook',
        summary: 'Update a webhook subscription',
        description:
          'Changes the URL, filters, headers or enabled flag; rotateSecret true issues a new secret and returns it once. Requires ADMIN role or higher.',
        tags: ['admin', 'webhook'],
        response: webhookUpdateResponses.response,
      },
      config: { responseSchemas: webhookUpdateResponses.check },
    },
    (request, reply) => updateWebhook(service, request, reply)
  );

  // DELETE /v1/admin/webhooks/:id — remove a subscription
  fastify.delete(
    '/v1/admin/webhooks/:id',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ params: idParam }),
        operationId: 'deleteWebhook',
        summary: 'Delete a webhook subscription',
        description:
          'Permanently removes the subscription and stops all deliveries to it. Requires ADMIN role or higher.',
        tags: ['admin', 'webhook'],
        response: { 204: { description: 'Subscription deleted' } },
      },
    },
    (request, reply) => deleteWebhook(service, request, reply)
  );

  // GET /v1/admin/webhooks/:id/deliveries — recent delivery log
  fastify.get(
    '/v1/admin/webhooks/:id/deliveries',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ params: idParam, query: deliveriesQuery }),
        querystring: deliveriesQuerystring,
        operationId: 'listWebhookDeliveries',
        summary: 'List webhook deliveries',
        description:
          "Returns a subscription's delivery attempts, newest first, in keyset pages (default 50, max 200 per page): pass the nextCursor of the response as cursor for the next page; nextCursor is null on the last. Each carries status, HTTP code and retry schedule. Requires ADMIN role or higher.",
        tags: ['admin', 'webhook'],
        response: webhookDeliveriesResponses.response,
      },
      config: { responseSchemas: webhookDeliveriesResponses.check },
    },
    (request, reply) => listWebhookDeliveries(service, request, reply)
  );

  // POST /v1/admin/webhooks/:id/test — send a sample ping event
  fastify.post(
    '/v1/admin/webhooks/:id/test',
    {
      preHandler: [requireAdmin],
      schema: {
        ...requestSchemas({ params: idParam }),
        operationId: 'testWebhook',
        summary: 'Send a test webhook ping',
        description:
          "Sends a sample ping event to the subscription's URL and returns the delivery result. Records a delivery. Requires ADMIN role or higher.",
        tags: ['admin', 'webhook'],
        response: webhookTestResponses.response,
      },
      config: { responseSchemas: webhookTestResponses.check },
    },
    (request, reply) => testWebhook(fastify, service, request, reply)
  );
}
