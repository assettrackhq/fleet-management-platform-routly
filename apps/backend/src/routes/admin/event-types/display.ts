import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction } from '../../../lib/logger/audit.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { withOrgDisplay } from '../../../services/events/displayOverride.js';
import {
  clearDisplayOverride,
  findDisplayOverride,
  findVisibleEventType,
  getEventTypeConfig,
  getEventTypeRef,
  saveDisplayOverride,
} from '../../../services/events/eventTypeStore.js';
import { forbidden, notFound } from '../../../utils/httpErrors.js';
import { auditEventType } from './audit.js';
import { eventTypeIdParam, type updateEventTypeSchema } from './schemas.js';

type UpdateEventTypeBody = ReturnType<typeof updateEventTypeSchema.parse>;

/**
 * System event types are global rows, so only SUPER_ADMIN edits them. Every
 * other admin edits the display of one as their organization's override.
 */
export function editsSystemTypeAsOrganization(request: FastifyRequest, isSystem: boolean) {
  return isSystem && request.role !== 'SUPER_ADMIN';
}

async function sendOrgView(
  fastify: FastifyInstance,
  organizationId: string,
  id: string,
  reply: FastifyReply
) {
  const row = await getEventTypeConfig(fastify, id);
  const [merged] = await withOrgDisplay(fastify.prisma, organizationId, [row]);
  return reply.send(merged);
}

/** An org admin's PATCH of a system type: display only, into the override. */
export async function updateSystemDisplay(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply,
  eventTypeId: string,
  data: UpdateEventTypeBody
) {
  const organizationId = requireOrganizationId(request);
  const refused = Object.entries(data)
    .filter(([key, value]) => key !== 'displayConfig' && value !== undefined)
    .map(([key]) => key);
  if (refused.length > 0) {
    forbidden(
      `System event types are shared by every organization; only displayConfig can be changed, for this organization. Refused: ${refused.join(', ')}`
    );
  }

  const previous = await findDisplayOverride(fastify, organizationId, eventTypeId);
  if (data.displayConfig === null) {
    await clearDisplayOverride(fastify, organizationId, eventTypeId);
  } else if (data.displayConfig !== undefined) {
    const displayConfig = data.displayConfig as Prisma.InputJsonValue;
    await saveDisplayOverride(fastify, organizationId, eventTypeId, displayConfig);
  }
  if (data.displayConfig !== undefined) {
    const type = await getEventTypeRef(fastify, eventTypeId);
    auditEventType(fastify, request, AuditAction.EVENT_TYPE_UPDATED, type, {
      before: { displayConfig: previous?.displayConfig ?? null },
      after: { displayConfig: data.displayConfig },
    });
  }
  return sendOrgView(fastify, organizationId, eventTypeId, reply);
}

/** Drops this organization's display override: the system default shows again. */
export async function resetEventTypeDisplay(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const organizationId = requireOrganizationId(request);
  const { id } = eventTypeIdParam.parse(request.params);
  const existing = await findVisibleEventType(fastify, organizationId, id);
  if (!existing) {
    notFound('Event type not found');
  }
  const previous = await findDisplayOverride(fastify, organizationId, id);
  await clearDisplayOverride(fastify, organizationId, id);
  if (previous) {
    auditEventType(fastify, request, AuditAction.EVENT_TYPE_UPDATED, existing, {
      before: { displayConfig: previous.displayConfig },
      after: { displayConfig: null },
    });
  }
  return sendOrgView(fastify, organizationId, id, reply);
}
