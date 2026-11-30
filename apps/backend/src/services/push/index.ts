import type { FastifyInstance } from 'fastify';

interface PushMessage {
  token: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}

/**
 * What a push transport has to do. Nothing implements it yet.
 *
 * Push is the one alert channel with no foundation in this stack: no APNs key,
 * no FCM project, no Expo credential, and choosing between them is a product
 * decision rather than a technical one. Rather than leave the channel silently
 * broken, everything around the send exists — the token lands somewhere, the
 * rule can ask for the channel, and the delivery row says why nothing arrived.
 *
 * Turning it on means writing one class and decorating `fastify.push` with it.
 * Nothing above this interface changes.
 */
interface PushTransport {
  send(messages: PushMessage[]): Promise<void>;
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Undefined until a transport is configured; guard every use. */
    push?: PushTransport;
  }
}

/** Every live token for these users, newest registration first. */
export async function tokensForUsers(
  fastify: FastifyInstance,
  userIds: string[]
): Promise<string[]> {
  if (userIds.length === 0) return [];
  const rows = await fastify.prisma.deviceToken.findMany({
    where: { userId: { in: userIds } },
    orderBy: { lastSeenAt: 'desc' },
    select: { token: true },
  });
  return rows.map((row) => row.token);
}
