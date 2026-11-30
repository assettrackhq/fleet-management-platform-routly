import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { getAccessibleGroupIds } from '../../lib/rbac/index.js';
import { badRequest } from '../../utils/httpErrors.js';
import { invalidateProfiles } from '../analysis-config/AnalysisProfileService.js';

const PARENT = { parent: { select: { id: true, name: true } } } as const;

/** Grant-restricted USERs only see their accessible groups. */
async function visibleGroups(
  fastify: FastifyInstance,
  request: FastifyRequest,
  where: Prisma.GroupWhereInput
) {
  const accessibleGroupIds = await getAccessibleGroupIds(fastify, request);
  if (accessibleGroupIds !== null) where.id = { in: accessibleGroupIds };
}

export function findGroup(fastify: FastifyInstance, id: string) {
  return fastify.prisma.group.findUnique({ where: { id } });
}

/** A new or moved group's parent must exist inside the same organisation. */
export async function assertParentInOrganization(
  fastify: FastifyInstance,
  organizationId: string | undefined,
  parentId: string
): Promise<void> {
  const parent = await findGroup(fastify, parentId);
  if (!parent || (organizationId && parent.organizationId !== organizationId)) {
    badRequest('Parent group not found');
  }
}

export async function listGroupsPage(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  query: { page: number; limit: number; search?: string; parentId?: string | null }
) {
  const { page, limit, search, parentId } = query;
  const where: Prisma.GroupWhereInput = { organizationId };
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }
  // null = root groups
  if (parentId !== undefined) where.parentId = parentId;
  await visibleGroups(fastify, request, where);

  const total = await fastify.prisma.group.count({ where });
  const groups = await fastify.prisma.group.findMany({
    where,
    include: {
      ...PARENT,
      children: { select: { id: true, name: true } },
      _count: { select: { vehicles: true, children: true } },
    },
    orderBy: { name: 'asc' },
    skip: (page - 1) * limit,
    take: limit,
  });
  return { groups, total };
}

/** The groups a tree is built from, capped to keep memory bounded. */
export async function listGroupsForTree(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  search: string | undefined,
  limit: number
) {
  const where: Prisma.GroupWhereInput = { organizationId };
  if (search) where.name = { contains: search, mode: 'insensitive' };
  await visibleGroups(fastify, request, where);

  return fastify.prisma.group.findMany({
    where,
    include: { _count: { select: { vehicles: true } } },
    orderBy: { name: 'asc' },
    take: limit,
  });
}

export function findGroupDetail(fastify: FastifyInstance, id: string) {
  return fastify.prisma.group.findUnique({
    where: { id },
    include: {
      ...PARENT,
      children: { select: { id: true, name: true } },
      vehicles: {
        select: { id: true, name: true, plateNumber: true, archivedAt: true },
        orderBy: { name: 'asc' },
      },
    },
  });
}

export function findGroupWithCounts(fastify: FastifyInstance, id: string) {
  return fastify.prisma.group.findUnique({
    where: { id },
    include: { _count: { select: { vehicles: true, children: true } } },
  });
}

export async function createGroup(
  fastify: FastifyInstance,
  organizationId: string,
  data: { name: string; description?: string | null; parentId?: string | null }
) {
  const group = await fastify.prisma.group.create({
    data: {
      name: data.name,
      description: data.description ?? undefined,
      organization: { connect: { id: organizationId } },
      parent: data.parentId ? { connect: { id: data.parentId } } : undefined,
    },
    include: PARENT,
  });
  // Ingest walks the group tree from the cached profiles of the organisation.
  await invalidateProfiles(fastify.cache, organizationId);
  return group;
}

export async function updateGroup(
  fastify: FastifyInstance,
  id: string,
  data: { name?: string; description?: string | null; parentId?: string | null }
) {
  const updateData: Prisma.GroupUpdateInput = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.parentId !== undefined) {
    updateData.parent = data.parentId ? { connect: { id: data.parentId } } : { disconnect: true };
  }
  const group = await fastify.prisma.group.update({
    where: { id },
    data: updateData,
    include: PARENT,
  });
  await invalidateProfiles(fastify.cache, group.organizationId);
  return group;
}

export async function deleteGroup(fastify: FastifyInstance, id: string): Promise<void> {
  const { organizationId } = await fastify.prisma.group.delete({
    where: { id },
    select: { organizationId: true },
  });
  await invalidateProfiles(fastify.cache, organizationId);
}
