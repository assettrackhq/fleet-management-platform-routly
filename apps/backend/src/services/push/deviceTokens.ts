import type { DevicePlatform } from '@prisma/client';
import type { FastifyInstance } from 'fastify';

/**
 * Upserted on the token: reinstalling gives the same device a new token, and
 * switching accounts gives the same token a new owner. Keyed the other way
 * round, one phone would accumulate a row per launch.
 */
export async function registerDeviceToken(
  fastify: FastifyInstance,
  userId: string,
  token: string,
  platform: DevicePlatform
): Promise<void> {
  const { organizationId } = await fastify.prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { organizationId: true },
  });
  await fastify.prisma.deviceToken.upsert({
    where: { token },
    create: { organizationId, token, platform, userId },
    update: { organizationId, userId, platform, lastSeenAt: new Date() },
  });
}

export async function unregisterDeviceToken(
  fastify: FastifyInstance,
  userId: string,
  token: string
): Promise<void> {
  await fastify.prisma.deviceToken.deleteMany({ where: { token, userId } });
}
