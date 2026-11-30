import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { forgetConfig } from '../ingest/configCache.js';
import { type ChannelChanges, saveChannels } from '../notifications/preferences.js';

export function findUserWithOrganization(fastify: FastifyInstance, userId: string) {
  return fastify.prisma.user.findUnique({
    where: { id: userId },
    include: { Organization: { select: { id: true, name: true, slug: true } } },
  });
}

/** The user's preferences; the first read creates the row with defaults. */
export async function getOrCreatePreferences(fastify: FastifyInstance, userId: string) {
  const existing = await fastify.prisma.userPreferences.findUnique({ where: { userId } });
  if (existing) return existing;
  const { organizationId } = await fastify.prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { organizationId: true },
  });
  const created = await fastify.prisma.userPreferences.create({ data: { userId, organizationId } });
  fastify.log.info({ userId }, 'Created default user preferences');
  return created;
}

/**
 * A row may not exist yet for this user, so this is one upsert rather than a
 * find, a create and an update, with a window where two concurrent requests
 * could both try to create.
 */
export async function savePreferences(
  fastify: FastifyInstance,
  userId: string,
  data: Omit<Prisma.UserPreferencesUncheckedUpdateInput, 'userId'>,
  channels: ChannelChanges = {}
) {
  const { organizationId } = await fastify.prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { organizationId: true },
  });
  const saved = await fastify.prisma.$transaction(async (tx) => {
    await saveChannels(tx, { id: userId, organizationId }, channels);
    return tx.userPreferences.upsert({
      where: { userId },
      create: {
        ...(data as Omit<Prisma.UserPreferencesUncheckedCreateInput, 'userId' | 'organizationId'>),
        userId,
        organizationId,
      },
      update: data,
    });
  });
  // Ingest remembers who is told what; the next batch reads the new choice.
  await forgetConfig(fastify.cache, organizationId, 'notify-users');
  return saved;
}
