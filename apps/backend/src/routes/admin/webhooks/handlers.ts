import type { FastifyReply, FastifyRequest } from 'fastify';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import {
  assertPublicWebhookUrl,
  BlockedWebhookUrlError,
  type WebhookSubscriptionService,
} from '../../../services/webhooks/index.js';
import { badRequest, notFound } from '../../../utils/httpErrors.js';
import { createBody, deliveriesQuery, idParam, updateBody } from './schemas.js';

/**
 * Reject a subscription whose URL resolves to a private/loopback/link-local/
 * metadata address (SSRF). Translates the guard error into a 400.
 */
async function assertSafeWebhookUrl(url: string): Promise<void> {
  try {
    await assertPublicWebhookUrl(url);
  } catch (error) {
    if (error instanceof BlockedWebhookUrlError) badRequest(error.message);
    throw error;
  }
}

function requireOrg(request: FastifyRequest): string {
  const organizationId = requireOrganizationId(request);
  if (!organizationId) badRequest('Organization context required');
  return organizationId!;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}

// GET /v1/admin/webhooks — list org subscriptions (secret masked)
export async function listWebhooks(
  service: WebhookSubscriptionService,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const organizationId = requireOrg(request);
  const subs = await service.list(organizationId);
  return reply.send({ data: subs.map((s) => service.toView(s)) });
}

// POST /v1/admin/webhooks — create a subscription (secret generated if absent)
export async function createWebhook(
  service: WebhookSubscriptionService,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const organizationId = requireOrg(request);
  const body = createBody.parse(request.body);
  await assertSafeWebhookUrl(body.url);
  try {
    const sub = await service.create({ organizationId, ...body });
    // Return the full secret ONCE on creation so the caller can store it.
    return reply.code(201).send({ ...service.toView(sub), secret: sub.secret });
  } catch (error) {
    if (isUniqueViolation(error)) {
      badRequest('A webhook subscription for this URL already exists');
    }
    throw error;
  }
}

// GET /v1/admin/webhooks/:id — fetch one (secret masked)
export async function getWebhook(
  service: WebhookSubscriptionService,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const organizationId = requireOrg(request);
  const { id } = idParam.parse(request.params);
  const sub = await service.getOrThrow(organizationId, id);
  if (!sub) notFound('Webhook subscription not found');
  return reply.send(service.toView(sub!));
}

// PATCH /v1/admin/webhooks/:id — update (and optionally rotate the secret)
export async function updateWebhook(
  service: WebhookSubscriptionService,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const organizationId = requireOrg(request);
  const { id } = idParam.parse(request.params);
  const body = updateBody.parse(request.body);
  if (body.url !== undefined) await assertSafeWebhookUrl(body.url);
  try {
    const sub = await service.update(organizationId, id, body);
    if (!sub) notFound('Webhook subscription not found');
    // If the secret was rotated, surface the new value once.
    const view = service.toView(sub!);
    return reply.send(body.rotateSecret ? { ...view, secret: sub!.secret } : view);
  } catch (error) {
    if (isUniqueViolation(error)) {
      badRequest('A webhook subscription for this URL already exists');
    }
    throw error;
  }
}

// DELETE /v1/admin/webhooks/:id — remove a subscription
export async function deleteWebhook(
  service: WebhookSubscriptionService,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const organizationId = requireOrg(request);
  const { id } = idParam.parse(request.params);
  const deleted = await service.delete(organizationId, id);
  if (!deleted) notFound('Webhook subscription not found');
  return reply.code(204).send();
}

// GET /v1/admin/webhooks/:id/deliveries — recent delivery log
export async function listWebhookDeliveries(
  service: WebhookSubscriptionService,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const organizationId = requireOrg(request);
  const { id } = idParam.parse(request.params);
  const sub = await service.getOrThrow(organizationId, id);
  if (!sub) notFound('Webhook subscription not found');

  const query = deliveriesQuery.parse(request.query);
  const { data, nextCursor } = await service.listDeliveries(organizationId, id, query);
  return reply.send({
    nextCursor,
    data: data.map((d) => ({
      id: d.id,
      eventId: d.eventId,
      activityId: d.activityId,
      status: d.status,
      statusCode: d.statusCode,
      failureReason: d.failureReason,
      attemptCount: d.attemptCount,
      nextRetryAt: d.nextRetryAt?.toISOString() ?? null,
      lastAttemptAt: d.lastAttemptAt?.toISOString() ?? null,
      createdAt: d.createdAt.toISOString(),
    })),
  });
}
