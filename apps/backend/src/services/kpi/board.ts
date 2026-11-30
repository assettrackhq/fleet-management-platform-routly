import { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';

type CardFields = Omit<Prisma.KpiCardUncheckedCreateInput, 'organizationId' | 'config'>;
const asJson = (config: unknown) => config as Prisma.InputJsonObject;

/** The organisation's cards in board order, and the user's own arrangement (null if never set). */
export async function loadBoard(
  fastify: FastifyInstance,
  organizationId: string,
  userId: string | undefined
) {
  const [cards, preferences] = await Promise.all([
    fastify.prisma.kpiCard.findMany({
      where: { organizationId },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    }),
    userId
      ? fastify.prisma.userPreferences.findUnique({
          where: { userId },
          select: { kpiLayout: true },
        })
      : null,
  ]);
  return { cards, layout: preferences?.kpiLayout ?? null };
}

export function createCard(
  fastify: FastifyInstance,
  organizationId: string,
  data: CardFields & { config: unknown }
) {
  return fastify.prisma.kpiCard.create({
    data: { ...data, config: asJson(data.config), organizationId },
  });
}

export function findCard(fastify: FastifyInstance, organizationId: string, id: string) {
  return fastify.prisma.kpiCard.findFirst({ where: { id, organizationId } });
}

export function updateCard(
  fastify: FastifyInstance,
  id: string,
  data: Partial<CardFields> & { config?: unknown }
) {
  const { config, ...rest } = data;
  return fastify.prisma.kpiCard.update({
    where: { id },
    data: { ...rest, ...(config === undefined ? {} : { config: asJson(config) }) },
  });
}

export async function deleteCard(fastify: FastifyInstance, id: string): Promise<void> {
  await fastify.prisma.kpiCard.delete({ where: { id } });
}

/**
 * Upserted rather than updated: a user who has never opened Settings has no
 * preferences row, and dragging a card should not be the thing that fails
 * because of it.
 */
export async function saveLayout(
  fastify: FastifyInstance,
  userId: string,
  layout: unknown
): Promise<void> {
  const kpiLayout = layout === null ? Prisma.DbNull : (layout as Prisma.InputJsonObject);
  const { organizationId } = await fastify.prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { organizationId: true },
  });
  await fastify.prisma.userPreferences.upsert({
    where: { userId },
    update: { kpiLayout },
    create: { organizationId, userId, kpiLayout },
  });
}
