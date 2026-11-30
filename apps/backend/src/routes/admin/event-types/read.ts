import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { withOrgDisplay } from '../../../services/events/displayOverride.js';
import {
  findVisibleEventTypeBySlug,
  listVisibleEventTypes,
} from '../../../services/events/eventTypeStore.js';
import { notFound } from '../../../utils/httpErrors.js';
import { eventTypeSlugParam, listQuerySchema } from './schemas.js';

export async function listEventTypes(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const organizationId = requireOrganizationId(request);
  const filter = listQuerySchema.parse(request.query);

  const eventTypes = await listVisibleEventTypes(fastify, organizationId, filter);

  const data = await withOrgDisplay(fastify.prisma, organizationId, eventTypes);
  return reply.send({ data, count: data.length });
}

export async function getEventTypeBySlug(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const organizationId = requireOrganizationId(request);
  const { slug } = eventTypeSlugParam.parse(request.params);

  const eventType = await findVisibleEventTypeBySlug(fastify, organizationId, slug);

  if (!eventType) {
    notFound('Event type not found');
  }

  const [merged] = await withOrgDisplay(fastify.prisma, organizationId, [eventType]);
  return reply.send(merged);
}
