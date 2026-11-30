import type { FastifyInstance } from 'fastify';

/** A pending delivery row, so a test ping shows in the delivery log. */
export async function createPendingDelivery(
  fastify: FastifyInstance,
  subscriptionId: string,
  eventId: string
) {
  const { organizationId } = await fastify.prisma.webhookSubscription.findUniqueOrThrow({
    where: { id: subscriptionId },
    select: { organizationId: true },
  });
  return fastify.prisma.webhookDelivery.create({
    data: {
      organizationId,
      subscriptionId,
      eventId,
      status: 'PENDING',
      attemptCount: 0,
      nextRetryAt: new Date(),
    },
    select: { id: true },
  });
}

export function findDeliveryOutcome(fastify: FastifyInstance, deliveryId: string) {
  return fastify.prisma.webhookDelivery.findUnique({
    where: { id: deliveryId },
    select: { status: true, statusCode: true, failureReason: true },
  });
}
