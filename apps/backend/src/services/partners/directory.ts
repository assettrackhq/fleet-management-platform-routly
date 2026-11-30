import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { partnerSelect } from './selects.js';
import { subtreeIds, tokenHolder } from './tree.js';

/** Every partner with its token hint and counts, name order. */
export async function listPartnersWithCounts(fastify: FastifyInstance) {
  const partners = await fastify.prisma.partner.findMany({
    orderBy: [{ name: 'asc' }],
    select: {
      ...partnerSelect,
      credential: { select: { hint: true, lastCheckOk: true, lastCheckedAt: true } },
      _count: { select: { children: true, channels: true, devices: true, Organization: true } },
    },
  });

  const allocated = await fastify.prisma.device.groupBy({
    by: ['partnerId'],
    where: { partnerId: { not: null }, organizationId: { not: null } },
    _count: { _all: true },
  });
  const allocatedByPartner = new Map(allocated.map((row) => [row.partnerId, row._count._all]));

  return { partners, allocatedByPartner };
}

/** Sub-dealers, customers across the subtree, pool counts and the token holder of one partner. */
export async function loadPartnerBook(fastify: FastifyInstance, id: string) {
  // Customers of this partner and of every sub-dealer under it: a device in
  // an integrator's pool is allocated to somebody further down the chain,
  // so offering only this partner's own organisations would make the common
  // case impossible.
  const book = await subtreeIds(fastify, id);

  const [children, organizations, devices, free, holder] = await Promise.all([
    fastify.prisma.partner.findMany({ where: { parentId: id }, select: partnerSelect }),
    fastify.prisma.organization.findMany({
      where: { partnerId: { in: book } },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        isActive: true,
        partnerId: true,
        partner: { select: { id: true, name: true } },
        _count: { select: { Vehicle: true, User: true } },
      },
    }),
    fastify.prisma.device.count({ where: { partnerId: id } }),
    fastify.prisma.device.count({ where: { partnerId: id, organizationId: null } }),
    tokenHolder(fastify, id),
  ]);

  return { children, organizations, devices, free, holder };
}

export function findPartnerBySlug(fastify: FastifyInstance, slug: string) {
  return fastify.prisma.partner.findUnique({ where: { slug } });
}

export function createPartner(fastify: FastifyInstance, data: Prisma.PartnerUncheckedCreateInput) {
  return fastify.prisma.partner.create({
    data: { ...data, parentId: data.parentId ?? null },
    select: partnerSelect,
  });
}

export function updatePartner(
  fastify: FastifyInstance,
  id: string,
  data: Prisma.PartnerUncheckedUpdateInput
) {
  return fastify.prisma.partner.update({ where: { id }, data, select: partnerSelect });
}

/** What still hangs off a partner and so blocks its deletion. */
export async function partnerDeleteBlockers(fastify: FastifyInstance, id: string) {
  const [children, organizations, allocated] = await Promise.all([
    fastify.prisma.partner.count({ where: { parentId: id } }),
    fastify.prisma.organization.count({ where: { partnerId: id } }),
    fastify.prisma.device.count({ where: { partnerId: id, organizationId: { not: null } } }),
  ]);
  return { children, organizations, allocated };
}

export async function deletePartner(fastify: FastifyInstance, id: string): Promise<void> {
  await fastify.prisma.partner.delete({ where: { id } });
}
