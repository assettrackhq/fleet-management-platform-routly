import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, diffSentFields } from '../../../lib/logger/audit.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { announceEventConfigChange } from '../../../services/events/eventConfigInvalidation.js';
import { assertSlugFree, isReservedSlug } from '../../../services/events/eventTypeSlugs.js';
import {
  createEventTypeConfig,
  deleteEventTypeConfig,
  findVisibleEventType,
  updateEventTypeConfig,
} from '../../../services/events/eventTypeStore.js';
import { badRequest, forbidden, notFound } from '../../../utils/httpErrors.js';
import { auditEventType } from './audit.js';
import { editsSystemTypeAsOrganization, updateSystemDisplay } from './display.js';
import { createEventTypeSchema, eventTypeIdParam, updateEventTypeSchema } from './schemas.js';
import { storedTriggerConfig } from './triggerConfig.js';

export async function createEventType(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const data = createEventTypeSchema.parse(request.body);

  if (isReservedSlug(data.slug)) {
    badRequest(
      'Slug collides with a reserved built-in event type (trip/idle/speeding/geofence/harsh/fuel) or a system state (moving/idling/parked/offline/in-geofence). Choose a different slug.'
    );
  }

  const organizationId = requireOrganizationId(request);

  await assertSlugFree(fastify, data.slug);

  const eventType = await createEventTypeConfig(fastify, {
    organizationId,
    domain: data.domain,
    name: data.name,
    slug: data.slug,
    description: data.description,
    triggerType: data.triggerType,
    triggerConfig: storedTriggerConfig(data.triggerType, data.triggerConfig),
    outputConfig: (data.outputConfig ?? {}) as Prisma.InputJsonValue,
    severity: data.severity,
    stateMode: data.stateMode ?? null,
    displayConfig: (data.displayConfig ?? null) as Prisma.InputJsonValue,
    isActive: data.isActive,
  });

  await announceEventConfigChange(fastify);
  auditEventType(fastify, request, AuditAction.EVENT_TYPE_CREATED, eventType);
  return reply.code(201).send(eventType);
}

export async function updateEventType(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const { id } = eventTypeIdParam.parse(request.params);
  const data = updateEventTypeSchema.parse(request.body);

  const organizationId = requireOrganizationId(request);
  const existing = await findVisibleEventType(fastify, organizationId, id);

  if (!existing) {
    notFound('Event type not found');
  }

  if (editsSystemTypeAsOrganization(request, existing.isSystem)) {
    return updateSystemDisplay(fastify, request, reply, id, data);
  }

  if (existing.isSystem && data.slug && data.slug !== existing.slug) {
    forbidden('Cannot update slug of system event types');
  }

  // System states show in Event setup like any other type, with editable
  // display — but their trigger is locked: nothing evaluates it on ingest,
  // and a custom threshold on one would pretend to configure the derivation.
  if (existing.isSystem) {
    for (const locked of ['triggerType', 'triggerConfig', 'stateMode'] as const) {
      if (data[locked] !== undefined) {
        forbidden(`Cannot update ${locked} of system event types`);
      }
    }
  }

  if (data.slug && data.slug !== existing.slug && isReservedSlug(data.slug)) {
    badRequest(
      'Slug collides with a reserved built-in event type (trip/idle/speeding/geofence/harsh/fuel). Choose a different slug.'
    );
  }

  if (data.slug && data.slug !== existing.slug) {
    await assertSlugFree(fastify, data.slug, existing.id);
  }

  const updateData: Prisma.EventTypeConfigUpdateInput = {};
  if (data.domain !== undefined) updateData.domain = data.domain;
  if (data.name !== undefined) updateData.name = data.name;
  if (data.slug !== undefined) updateData.slug = data.slug;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.triggerType !== undefined) updateData.triggerType = data.triggerType;
  // Either half changing checks the pair again: a new type against the stored
  // config, or a new config against the stored type.
  if (data.triggerType !== undefined || data.triggerConfig !== undefined) {
    updateData.triggerConfig = storedTriggerConfig(
      data.triggerType ?? existing.triggerType,
      data.triggerConfig ?? existing.triggerConfig
    );
  }
  if (data.outputConfig !== undefined)
    updateData.outputConfig = data.outputConfig as Prisma.InputJsonValue;
  if (data.severity !== undefined) updateData.severity = data.severity;
  if (data.stateMode !== undefined) updateData.stateMode = data.stateMode;
  if (data.displayConfig !== undefined)
    updateData.displayConfig = data.displayConfig as Prisma.InputJsonValue;
  if (data.isActive !== undefined) updateData.isActive = data.isActive;

  const eventType = await updateEventTypeConfig(fastify, id, updateData);

  await announceEventConfigChange(fastify);
  auditEventType(
    fastify,
    request,
    AuditAction.EVENT_TYPE_UPDATED,
    eventType,
    diffSentFields<Record<string, unknown>>(existing, data)
  );
  return reply.send(eventType);
}

export async function deleteEventType(
  fastify: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply
) {
  const { id } = eventTypeIdParam.parse(request.params);
  const organizationId = requireOrganizationId(request);

  const existing = await findVisibleEventType(fastify, organizationId, id);

  if (!existing) {
    notFound('Event type not found');
  }

  if (existing.isSystem) {
    forbidden('Cannot delete system event types');
  }

  await deleteEventTypeConfig(fastify, id);

  await announceEventConfigChange(fastify);
  auditEventType(fastify, request, AuditAction.EVENT_TYPE_DELETED, existing);
  return reply.code(204).send();
}
