import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { visibleTo } from './visibleTo.js';

export interface EventTypeListFilter {
  domain?: Prisma.EventTypeConfigWhereInput['domain'];
  isActive?: boolean;
  triggerType?: Prisma.EventTypeConfigWhereInput['triggerType'];
}

export function listVisibleEventTypes(
  fastify: FastifyInstance,
  organizationId: string,
  { domain, isActive, triggerType }: EventTypeListFilter
) {
  const where: Prisma.EventTypeConfigWhereInput = {
    ...visibleTo(organizationId),
    ...(domain && { domain }),
    ...(isActive !== undefined && { isActive }),
    ...(triggerType && { triggerType }),
  };
  return fastify.prisma.eventTypeConfig.findMany({
    where,
    orderBy: [{ domain: 'asc' }, { name: 'asc' }],
  });
}

export function findVisibleEventTypeBySlug(
  fastify: FastifyInstance,
  organizationId: string,
  slug: string
) {
  return fastify.prisma.eventTypeConfig.findFirst({
    where: { slug, ...visibleTo(organizationId) },
  });
}

export function findVisibleEventType(fastify: FastifyInstance, organizationId: string, id: string) {
  return fastify.prisma.eventTypeConfig.findFirst({
    where: { id, ...visibleTo(organizationId) },
  });
}

export function getEventTypeConfig(fastify: FastifyInstance, id: string) {
  return fastify.prisma.eventTypeConfig.findUniqueOrThrow({ where: { id } });
}

export function getEventTypeRef(fastify: FastifyInstance, id: string) {
  return fastify.prisma.eventTypeConfig.findUniqueOrThrow({
    where: { id },
    select: { id: true, name: true },
  });
}

export function createEventTypeConfig(
  fastify: FastifyInstance,
  data: Prisma.EventTypeConfigUncheckedCreateInput
) {
  return fastify.prisma.eventTypeConfig.create({ data });
}

export function updateEventTypeConfig(
  fastify: FastifyInstance,
  id: string,
  data: Prisma.EventTypeConfigUpdateInput
) {
  return fastify.prisma.eventTypeConfig.update({ where: { id }, data });
}

export async function deleteEventTypeConfig(fastify: FastifyInstance, id: string): Promise<void> {
  await fastify.prisma.eventTypeConfig.delete({ where: { id } });
}

export function findDisplayOverride(
  fastify: FastifyInstance,
  organizationId: string,
  eventTypeId: string
) {
  return fastify.prisma.eventTypeDisplayOverride.findUnique({
    where: { organizationId_eventTypeId: { organizationId, eventTypeId } },
  });
}

export async function saveDisplayOverride(
  fastify: FastifyInstance,
  organizationId: string,
  eventTypeId: string,
  displayConfig: Prisma.InputJsonValue
): Promise<void> {
  await fastify.prisma.eventTypeDisplayOverride.upsert({
    where: { organizationId_eventTypeId: { organizationId, eventTypeId } },
    create: { organizationId, eventTypeId, displayConfig },
    update: { displayConfig },
  });
}

export async function clearDisplayOverride(
  fastify: FastifyInstance,
  organizationId: string,
  eventTypeId: string
): Promise<void> {
  await fastify.prisma.eventTypeDisplayOverride.deleteMany({
    where: { organizationId, eventTypeId },
  });
}
