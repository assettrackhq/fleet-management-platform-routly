import type { FastifyInstance } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { expandGroupDescendants } from '../accessControl.js';

/**
 * The fleet filter and the grant expansion share this walk, so a fleet filtered
 * by a parent group has to return the vehicles of its children too. A one-level
 * filter is the failure that looks like working software: the page renders, the
 * count is plausible, and half the fleet is missing.
 */

/** A fastify whose group.findMany answers from a fixed parent → children map. */
function makeFastify(tree: Record<string, string[]>): FastifyInstance {
  const findMany = vi.fn(async ({ where }: { where: { parentId: { in: string[] } } }) =>
    where.parentId.in.flatMap((parent) => (tree[parent] ?? []).map((id) => ({ id })))
  );
  return { prisma: { group: { findMany } } } as unknown as FastifyInstance;
}

describe('expandGroupDescendants', () => {
  it('returns the group itself when it has no children', async () => {
    const ids = await expandGroupDescendants(makeFastify({}), 'org-1', ['leaf']);
    expect(ids).toEqual(['leaf']);
  });

  it('collects the whole subtree, not one level', async () => {
    const fastify = makeFastify({
      nordics: ['sweden', 'norway'],
      sweden: ['stockholm-depot'],
    });

    const ids = await expandGroupDescendants(fastify, 'org-1', ['nordics']);

    expect(new Set(ids)).toEqual(new Set(['nordics', 'sweden', 'norway', 'stockholm-depot']));
  });

  it('scopes every level to the organisation', async () => {
    const fastify = makeFastify({ nordics: ['sweden'] });

    await expandGroupDescendants(fastify, 'org-1', ['nordics']);

    for (const call of vi.mocked(fastify.prisma.group.findMany).mock.calls) {
      expect(call[0]).toMatchObject({ where: { organizationId: 'org-1' } });
    }
  });

  it('terminates on a cycle rather than walking it forever', async () => {
    const fastify = makeFastify({ a: ['b'], b: ['a'] });

    const ids = await expandGroupDescendants(fastify, 'org-1', ['a']);

    expect(new Set(ids)).toEqual(new Set(['a', 'b']));
  });
});
