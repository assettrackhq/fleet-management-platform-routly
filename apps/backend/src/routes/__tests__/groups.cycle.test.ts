import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';
import { isCircularParent } from '../../services/groups/hierarchy.js';

type GroupRecord = { parentId: string | null };

function makeFastifyWithGroups(groups: Record<string, GroupRecord | undefined>) {
  return {
    prisma: {
      group: {
        findUnique: async ({ where: { id } }: { where: { id: string } }) => {
          return groups[id] ?? null;
        },
      },
    },
  } as unknown as FastifyInstance;
}

describe('Group parent cycle detection', () => {
  it('returns false when no cycle is present', async () => {
    const fastify = makeFastifyWithGroups({
      parent: { parentId: null },
    });

    const result = await isCircularParent(fastify, 'group', 'parent');

    expect(result).toBe(false);
  });

  it('returns true when parent chain loops back to group', async () => {
    const fastify = makeFastifyWithGroups({
      parent: { parentId: 'child' },
      child: { parentId: 'group' },
      group: { parentId: null },
    });

    const result = await isCircularParent(fastify, 'group', 'parent');

    expect(result).toBe(true);
  });
});
