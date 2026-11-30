import type { AnalysisProfileKind, Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { visibleTo } from '../events/visibleTo.js';

/** Every override stored for one kind; group and vehicle rows within the given grants (null: all). */
export function listProfileRows(
  fastify: FastifyInstance,
  kind: AnalysisProfileKind,
  organizationId: string,
  vehicles: string[] | null,
  groups: string[] | null
) {
  return fastify.prisma.analysisProfile.findMany({
    where: {
      kind,
      OR: [
        { scope: 'SYSTEM' },
        { organizationId },
        { group: { organizationId, ...(groups ? { id: { in: groups } } : {}) } },
        { vehicle: { organizationId, ...(vehicles ? { id: { in: vehicles } } : {}) } },
      ],
    },
    orderBy: [{ scope: 'asc' }, { createdAt: 'asc' }],
  });
}

export function findVehicleAssetClass(
  fastify: FastifyInstance,
  organizationId: string,
  vehicleId: string
) {
  return fastify.prisma.vehicle.findFirst({
    where: { id: vehicleId, organizationId },
    select: { assetClass: true },
  });
}

export function findGroupInOrganization(
  fastify: FastifyInstance,
  organizationId: string,
  id: string
) {
  return fastify.prisma.group.findFirst({
    where: { id, organizationId },
    select: { id: true },
  });
}

export function findVehicleInOrganization(
  fastify: FastifyInstance,
  organizationId: string,
  id: string
) {
  return fastify.prisma.vehicle.findFirst({
    where: { id, organizationId },
    select: { id: true },
  });
}

export function findGroupOwner(fastify: FastifyInstance, id: string) {
  return fastify.prisma.group.findUnique({ where: { id }, select: { organizationId: true } });
}

export function findVehicleOwner(fastify: FastifyInstance, id: string) {
  return fastify.prisma.vehicle.findUnique({ where: { id }, select: { organizationId: true } });
}

export interface ProfileWrite {
  kind: AnalysisProfileKind;
  scope: 'ORGANIZATION' | 'GROUP' | 'VEHICLE';
  name?: string | null;
  config: Prisma.InputJsonObject;
  target: { organizationId: string | null; groupId: string | null; vehicleId: string | null };
}

/** At most one profile exists per kind and target, so the write is an upsert. */
export function upsertProfileRow(fastify: FastifyInstance, write: ProfileWrite) {
  const { kind, scope, name, config, target } = write;
  const where =
    scope === 'ORGANIZATION'
      ? { kind_organizationId: { kind, organizationId: target.organizationId! } }
      : scope === 'GROUP'
        ? { kind_groupId: { kind, groupId: target.groupId! } }
        : { kind_vehicleId: { kind, vehicleId: target.vehicleId! } };

  return fastify.prisma.analysisProfile.upsert({
    where,
    create: { kind, scope, name, config, ...target },
    // The version is what a stamped trip points at, so every edit is a new one.
    update: { name, config, version: { increment: 1 } },
  });
}

export function findProfileOwnership(fastify: FastifyInstance, id: string) {
  return fastify.prisma.analysisProfile.findUnique({
    where: { id },
    select: { kind: true, scope: true, organizationId: true, group: true, vehicle: true },
  });
}

export async function deleteProfileRow(fastify: FastifyInstance, id: string): Promise<void> {
  await fastify.prisma.analysisProfile.delete({ where: { id } });
}

/** The alert definitions an organization can see, for the settings page. */
export function listVisibleAlertEventTypes(fastify: FastifyInstance, organizationId: string) {
  return fastify.prisma.eventTypeConfig.findMany({
    where: { isActive: true, ...visibleTo(organizationId) },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      triggerType: true,
      triggerConfig: true,
      severity: true,
      domain: true,
    },
    orderBy: [{ domain: 'asc' }, { name: 'asc' }],
  });
}
