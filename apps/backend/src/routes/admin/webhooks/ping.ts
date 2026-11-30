import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import type {
  DeliverableSubscription,
  WebhookEventPayload,
  WebhookSubscriptionService,
} from '../../../services/webhooks/index.js';
import {
  createPendingDelivery,
  findDeliveryOutcome,
} from '../../../services/webhooks/testDelivery.js';
import { notFound } from '../../../utils/httpErrors.js';
import { idParam } from './schemas.js';

function toHeaders(value: unknown): Record<string, string> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, string>)
    : {};
}

// POST /v1/admin/webhooks/:id/test — send a sample ping event
export async function testWebhook(
  fastify: FastifyInstance,
  service: WebhookSubscriptionService,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const organizationId = requireOrganizationId(request);
  const { id } = idParam.parse(request.params);
  const sub = await service.getOrThrow(organizationId, id);
  if (!sub) notFound('Webhook subscription not found');

  const payload: WebhookEventPayload = {
    id: `ping_${Date.now()}`,
    type: 'WEBHOOK_TEST',
    vehicleId: 'test',
    timestamp: new Date().toISOString(),
    data: { message: 'This is a test ping from Routly' },
    organizationId,
  };

  // Record a delivery row so the ping appears in the delivery log, then
  // attempt synchronously so the caller learns the immediate outcome.
  const delivery = await createPendingDelivery(fastify, sub.id, payload.id);

  const deliverable: DeliverableSubscription = {
    id: sub.id,
    organizationId,
    url: sub.url,
    secret: sub.secret,
    headers: toHeaders(sub.headers),
  };

  await fastify.webhookDispatcher.attemptDelivery(delivery.id, deliverable, payload, 0);

  const result = await findDeliveryOutcome(fastify, delivery.id);

  return reply.send({
    deliveryId: delivery.id,
    status: result?.status ?? 'PENDING',
    statusCode: result?.statusCode ?? null,
    failureReason: result?.failureReason ?? null,
  });
}
