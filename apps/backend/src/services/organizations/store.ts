import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';

const PARTNER_REF = { select: { id: true, name: true, slug: true } } as const;

export interface OrganizationListFilter {
  search?: string;
  isActive?: boolean;
  page: number;
  limit: number;
}

export async function listOrganizationsPage(
  fastify: FastifyInstance,
  { search, isActive, page, limit }: OrganizationListFilter
) {
  const where = {
    ...(search && {
      OR: [
        { name: { contains: search, mode: 'insensitive' as const } },
        { slug: { contains: search, mode: 'insensitive' as const } },
      ],
    }),
    ...(isActive !== undefined && { isActive }),
  };

  const [organizations, total] = await Promise.all([
    fastify.prisma.organization.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        partner: PARTNER_REF,
        _count: { select: { User: true, Vehicle: true, Driver: true, Geofence: true } },
      },
    }),
    fastify.prisma.organization.count({ where }),
  ]);
  return { organizations, total };
}

export function findOrganizationWithCounts(fastify: FastifyInstance, id: string) {
  return fastify.prisma.organization.findUnique({
    where: { id },
    include: {
      partner: PARTNER_REF,
      _count: {
        select: {
          User: true,
          Vehicle: true,
          Driver: true,
          Geofence: true,
          Group: true,
          GeofenceGroup: true,
        },
      },
    },
  });
}

export function findOrganizationById(fastify: FastifyInstance, id: string) {
  return fastify.prisma.organization.findUnique({ where: { id } });
}

/** The organisation fields the onboarding console shows above its vehicles. */
export function findOrganizationHeader(fastify: FastifyInstance, id: string) {
  return fastify.prisma.organization.findUnique({
    where: { id },
    select: { id: true, name: true, slug: true, isActive: true, partnerId: true },
  });
}

export function findOrganizationBySlug(fastify: FastifyInstance, slug: string) {
  return fastify.prisma.organization.findUnique({ where: { slug } });
}

export function createOrganization(
  fastify: FastifyInstance,
  data: Prisma.OrganizationUncheckedCreateInput
) {
  return fastify.prisma.organization.create({ data, include: { partner: PARTNER_REF } });
}

export function updateOrganization(
  fastify: FastifyInstance,
  id: string,
  data: Prisma.OrganizationUncheckedUpdateInput
) {
  return fastify.prisma.organization.update({
    where: { id },
    data,
    include: { partner: PARTNER_REF },
  });
}

export async function partnerExists(fastify: FastifyInstance, partnerId: string) {
  const partner = await fastify.prisma.partner.findUnique({
    where: { id: partnerId },
    select: { id: true },
  });
  return partner !== null;
}
