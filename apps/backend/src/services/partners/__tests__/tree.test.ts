import type { FastifyInstance } from 'fastify';
import { beforeEach, describe, expect, it } from 'vitest';
import { partnerScope, sealSecret } from '../../../lib/crypto/secretBox.js';
import { ancestry, assertParentIsUsable, resolveToken, tokenHolder } from '../tree.js';

/**
 * The partner tree is editable, so `A.parent = B; B.parent = A` is two PATCHes
 * away and every walk up it has to be a loop with a guard. These tests are the
 * guard: without the `seen` set, the first case here hangs the process.
 */

type Node = { id: string; parentId: string | null };

function fakeFastify(nodes: Node[], tokens: Record<string, string> = {}) {
  const byId = new Map(nodes.map((node) => [node.id, node]));

  return {
    prisma: {
      partner: {
        findUnique: async ({ where }: { where: { id: string } }) => {
          const node = byId.get(where.id);
          return node ? { ...node, name: where.id } : null;
        },
      },
      partnerCredential: {
        findUnique: async ({ where }: { where: { partnerId: string } }) =>
          tokens[where.partnerId] ? { ciphertext: tokens[where.partnerId] } : null,
      },
    },
  } as unknown as FastifyInstance;
}

const CHAIN: Node[] = [
  { id: 'integrator', parentId: null },
  { id: 'dealer', parentId: 'integrator' },
  { id: 'sub', parentId: 'dealer' },
];

describe('ancestry', () => {
  it('walks from a partner up to the root', async () => {
    const chain = await ancestry(fakeFastify(CHAIN), 'sub');
    expect(chain.map((node) => node.id)).toEqual(['sub', 'dealer', 'integrator']);
  });

  it('stops on a loop instead of walking forever', async () => {
    const looped: Node[] = [
      { id: 'a', parentId: 'b' },
      { id: 'b', parentId: 'a' },
    ];
    const chain = await ancestry(fakeFastify(looped), 'a');
    expect(chain.map((node) => node.id)).toEqual(['a', 'b']);
  });

  it('is empty for a partner that does not exist', async () => {
    expect(await ancestry(fakeFastify(CHAIN), 'nobody')).toEqual([]);
  });
});

describe('assertParentIsUsable', () => {
  it('accepts no parent at all, which is what makes an integrator', async () => {
    await expect(assertParentIsUsable(fakeFastify(CHAIN), 'dealer', null)).resolves.toBeUndefined();
  });

  it('refuses a partner as its own parent', async () => {
    await expect(assertParentIsUsable(fakeFastify(CHAIN), 'dealer', 'dealer')).rejects.toThrow(
      /own parent/
    );
  });

  it('refuses a parent that sits below the partner', async () => {
    await expect(assertParentIsUsable(fakeFastify(CHAIN), 'dealer', 'sub')).rejects.toThrow(/loop/);
  });

  it('refuses a parent that does not exist', async () => {
    await expect(assertParentIsUsable(fakeFastify(CHAIN), 'dealer', 'ghost')).rejects.toThrow(
      /Parent partner not found/
    );
  });

  it('accepts a parent above the partner', async () => {
    await expect(
      assertParentIsUsable(fakeFastify(CHAIN), 'sub', 'integrator')
    ).resolves.toBeUndefined();
  });
});

describe('resolveToken', () => {
  const TOKEN = 'FlespiToken_integrator_0123456789';

  beforeEach(() => {
    process.env.SECRETS_MASTER_KEY = 'c'.repeat(64);
  });

  it('uses a partner’s own token when it has one', async () => {
    const fastify = fakeFastify(CHAIN, { dealer: sealSecret(TOKEN, partnerScope('dealer')) });
    const resolved = await resolveToken(fastify, 'dealer');
    expect(resolved).toMatchObject({ token: TOKEN, ownerId: 'dealer', isInherited: false });
  });

  it('inherits the integrator’s token for a sub-dealer that has none', async () => {
    const fastify = fakeFastify(CHAIN, {
      integrator: sealSecret(TOKEN, partnerScope('integrator')),
    });
    const resolved = await resolveToken(fastify, 'sub');
    expect(resolved).toMatchObject({ token: TOKEN, ownerId: 'integrator', isInherited: true });
  });

  it('prefers the nearest holder over a more distant one', async () => {
    const nearer = 'FlespiToken_dealer_9876543210';
    const fastify = fakeFastify(CHAIN, {
      integrator: sealSecret(TOKEN, partnerScope('integrator')),
      dealer: sealSecret(nearer, partnerScope('dealer')),
    });
    expect((await resolveToken(fastify, 'sub')).token).toBe(nearer);
  });

  it('says so when nobody in the chain holds a token', async () => {
    await expect(resolveToken(fakeFastify(CHAIN), 'sub')).rejects.toThrow(/No Flespi token/);
  });

  it('cannot open a token row that was moved to another partner by hand', async () => {
    // The row says `partnerId = 'dealer'` but the ciphertext was sealed for the
    // integrator — an UPDATE, not a reseal. It has to fail rather than work.
    const fastify = fakeFastify(CHAIN, {
      dealer: sealSecret(TOKEN, partnerScope('integrator')),
    });
    await expect(resolveToken(fastify, 'dealer')).rejects.toThrow(/Could not open/);
  });
});

describe('tokenHolder', () => {
  beforeEach(() => {
    process.env.SECRETS_MASTER_KEY = 'd'.repeat(64);
  });

  it('is the partner itself when it holds its own token', async () => {
    const fastify = fakeFastify(CHAIN, {
      dealer: sealSecret('a-token-16-chars', partnerScope('dealer')),
    });
    expect(await tokenHolder(fastify, 'dealer')).toMatchObject({ id: 'dealer' });
  });

  it('is the integrator for a sub-dealer selling on its account', async () => {
    const fastify = fakeFastify(CHAIN, {
      integrator: sealSecret('a-token-16-chars', partnerScope('integrator')),
    });
    expect(await tokenHolder(fastify, 'sub')).toMatchObject({ id: 'integrator' });
  });

  it('is null when nobody in the chain has one, so nothing claims a pool', async () => {
    expect(await tokenHolder(fakeFastify(CHAIN), 'sub')).toBeNull();
  });

  it('does not open the token to answer', async () => {
    // Sealed under the wrong scope: unopenable, but still a holder. The pool's
    // ownership must not depend on the master key being right.
    const fastify = fakeFastify(CHAIN, {
      integrator: sealSecret('a-token-16-chars', partnerScope('somebody-else')),
    });
    expect(await tokenHolder(fastify, 'sub')).toMatchObject({ id: 'integrator' });
    await expect(resolveToken(fastify, 'sub')).rejects.toThrow(/Could not open/);
  });
});
