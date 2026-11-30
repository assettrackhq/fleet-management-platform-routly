import type { FastifyInstance } from 'fastify';

/**
 * Check if setting parentId would create a circular reference
 */
export async function isCircularParent(
  fastify: FastifyInstance,
  groupId: string,
  parentId: string
): Promise<boolean> {
  let currentId: string | null = parentId;
  let steps = 0;

  while (currentId) {
    if (currentId === groupId) {
      return true;
    }

    const parent: { parentId: string | null } | null = await fastify.prisma.group.findUnique({
      where: { id: currentId },
      select: { parentId: true },
    });

    currentId = parent?.parentId ?? null;
    steps += 1;

    if (steps > 1000) {
      return true;
    }
  }

  return false;
}
