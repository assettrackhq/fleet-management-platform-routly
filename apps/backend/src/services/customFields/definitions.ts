import { Prisma } from '@prisma/client';
import { CreateCustomFieldSchema, type UpdateCustomFieldSchema } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import { conflict, notFound } from '../../utils/httpErrors.js';
import { lockCustomFields } from './index.js';

type CreateInput = ReturnType<typeof CreateCustomFieldSchema.parse>;
type UpdateInput = ReturnType<typeof UpdateCustomFieldSchema.parse>;

export function listDefinitions(
  fastify: FastifyInstance,
  organizationId: string,
  entity: 'VEHICLE'
) {
  return fastify.prisma.customFieldDefinition.findMany({
    where: { organizationId, entity },
    orderBy: [{ position: 'asc' }, { key: 'asc' }],
  });
}

export function createDefinition(
  fastify: FastifyInstance,
  organizationId: string,
  data: CreateInput
) {
  return fastify.prisma.$transaction(async (tx) => {
    await lockCustomFields(tx, organizationId);
    return tx.customFieldDefinition.create({
      data: { ...data, organizationId, options: data.options ?? Prisma.DbNull },
    });
  });
}

/** Key and type are immutable; an option still in use by a vehicle cannot be removed. */
export function updateDefinition(
  fastify: FastifyInstance,
  organizationId: string,
  id: string,
  patch: UpdateInput
) {
  return fastify.prisma.$transaction(async (tx) => {
    await lockCustomFields(tx, organizationId);
    const existing = await tx.customFieldDefinition.findFirst({ where: { id, organizationId } });
    if (!existing) notFound('Custom field not found');
    const merged = CreateCustomFieldSchema.parse({
      entity: existing.entity,
      key: existing.key,
      label: existing.label,
      type: existing.type,
      required: existing.required,
      options: existing.options,
      position: existing.position,
      ...patch,
    });
    const removed = Array.isArray(existing.options)
      ? existing.options.filter(
          (v): v is string => typeof v === 'string' && !merged.options?.includes(v)
        )
      : [];
    if (removed.length) {
      const count = await tx.vehicle.count({
        where: {
          organizationId,
          OR: removed.map((value) => ({
            customFields: { path: [existing.key], equals: value },
          })),
        },
      });
      if (count) conflict(`${count} vehicle(s) use an option being removed`);
    }
    return tx.customFieldDefinition.update({
      where: { id, organizationId },
      data: { ...patch, options: merged.options ?? Prisma.DbNull },
    });
  });
}

/** Deletes the definition and strips its values from every organisation vehicle, together. */
export async function deleteDefinition(
  fastify: FastifyInstance,
  organizationId: string,
  id: string
): Promise<void> {
  await fastify.prisma.$transaction(async (tx) => {
    await lockCustomFields(tx, organizationId);
    const existing = await tx.customFieldDefinition.findFirst({ where: { id, organizationId } });
    if (!existing) notFound('Custom field not found');
    await tx.$executeRaw`UPDATE "vehicle" SET "custom_fields" = "custom_fields" - ${existing.key}, "updated_at" = NOW() WHERE "organization_id" = ${organizationId}::uuid AND "custom_fields" ? ${existing.key}`;
    await tx.customFieldDefinition.delete({ where: { id, organizationId } });
  });
}
