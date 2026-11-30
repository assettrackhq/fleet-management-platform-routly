import type { FastifyInstance } from 'fastify';
import { openSecret, partnerScope } from '../../lib/crypto/secretBox.js';
import { badRequest, notFound } from '../../utils/httpErrors.js';

/**
 * The partner tree, and whose token a given partner sells on.
 *
 * Depth is not fixed anywhere, so every walk here is a loop with a guard rather
 * than a join to a known number of levels. The guard is not theoretical: the
 * parent is editable, and `A.parent = B; B.parent = A` is two `PATCH`es away.
 */

/** Deep enough for any real distribution chain; short enough to bound a walk. */
const MAX_DEPTH = 16;

export interface PartnerNode {
  id: string;
  parentId: string | null;
}

export async function loadPartner(fastify: FastifyInstance, id: string) {
  const partner = await fastify.prisma.partner.findUnique({
    where: { id },
    include: {
      // The hint and the last check, never the ciphertext: the detail page
      // shows whether the stored token still works, and it could not while
      // this select stopped at the hint.
      credential: {
        select: {
          hint: true,
          provider: true,
          lastCheckedAt: true,
          lastCheckOk: true,
          lastCheckError: true,
        },
      },
    },
  });
  if (!partner) notFound('Partner not found');
  return partner;
}

/**
 * The partner itself, then its parent, then its parent's parent. Stops at the
 * root, at `MAX_DEPTH`, or at the first id it has already seen.
 */
export async function ancestry(fastify: FastifyInstance, id: string): Promise<PartnerNode[]> {
  const chain: PartnerNode[] = [];
  const seen = new Set<string>();

  let current: string | null = id;
  while (current && !seen.has(current) && chain.length < MAX_DEPTH) {
    seen.add(current);
    const node: PartnerNode | null = await fastify.prisma.partner.findUnique({
      where: { id: current },
      select: { id: true, parentId: true },
    });
    if (!node) break;
    chain.push(node);
    current = node.parentId;
  }

  return chain;
}

/**
 * This partner and everything below it, breadth-first.
 *
 * The pool belongs to the integrator and the customers belong to its
 * sub-dealers, so "who can this device go to" is a question about the subtree,
 * not about one row. Bounded by `MAX_DEPTH` and by a seen set, for the same
 * reason `ancestry` is.
 */
export async function subtreeIds(fastify: FastifyInstance, id: string): Promise<string[]> {
  const found = [id];
  const seen = new Set(found);

  let frontier = [id];
  for (let depth = 0; depth < MAX_DEPTH && frontier.length > 0; depth += 1) {
    const children = await fastify.prisma.partner.findMany({
      where: { parentId: { in: frontier } },
      select: { id: true },
    });

    frontier = children.map((child) => child.id).filter((child) => !seen.has(child));
    for (const child of frontier) {
      seen.add(child);
      found.push(child);
    }
  }

  return found;
}

/**
 * Refuse a parent that would close a loop, or point a partner at itself.
 * Walks *up from the proposed parent* — if the partner appears there, the edge
 * would make a cycle.
 */
export async function assertParentIsUsable(
  fastify: FastifyInstance,
  partnerId: string | null,
  parentId: string | null | undefined
): Promise<void> {
  if (!parentId) return;
  if (parentId === partnerId) badRequest('A partner cannot be its own parent');

  const parent = await fastify.prisma.partner.findUnique({
    where: { id: parentId },
    select: { id: true },
  });
  if (!parent) badRequest('Parent partner not found');

  if (!partnerId) return;
  const chain = await ancestry(fastify, parentId);
  if (chain.some((node) => node.id === partnerId)) {
    badRequest('That parent is below this partner, which would make a loop');
  }
  if (chain.length >= MAX_DEPTH) {
    badRequest(`A partner chain may be at most ${MAX_DEPTH} deep`);
  }
}

/**
 * Which partner in the chain holds the token, without opening it.
 *
 * The pool belongs to the holder: a sub-dealer selling on its integrator's
 * account has no inventory of its own, and syncing one for it would make a
 * second row for every physical device — two rows that could each be allocated,
 * to two different customers, until the globally unique `Device.ident` refused
 * the second with an error about a vehicle nobody had mentioned.
 */
export async function tokenHolder(
  fastify: FastifyInstance,
  partnerId: string
): Promise<{ id: string; name: string } | null> {
  for (const node of await ancestry(fastify, partnerId)) {
    const credential = await fastify.prisma.partnerCredential.findUnique({
      where: { partnerId: node.id },
      select: { partnerId: true },
    });
    if (!credential) continue;

    const partner = await fastify.prisma.partner.findUnique({
      where: { id: node.id },
      select: { id: true, name: true },
    });
    return partner;
  }
  return null;
}

export interface ResolvedToken {
  token: string;
  /** Which partner in the chain actually holds it. */
  ownerId: string;
  /** True when the token came from an ancestor rather than this partner. */
  isInherited: boolean;
}

/**
 * The token a partner operates with: its own, or the nearest ancestor's.
 *
 * This is what makes a sub-dealer work. It sells on the integrator's Flespi
 * account, so it has no credential row of its own and must not need one.
 */
export async function resolveToken(
  fastify: FastifyInstance,
  partnerId: string
): Promise<ResolvedToken> {
  const chain = await ancestry(fastify, partnerId);

  for (const node of chain) {
    const credential = await fastify.prisma.partnerCredential.findUnique({
      where: { partnerId: node.id },
      select: { ciphertext: true },
    });
    if (!credential) continue;

    return {
      // Sealed under the holder's id, so this is the one place that knows the
      // difference between holding a token and inheriting one.
      token: openSecret(credential.ciphertext, partnerScope(node.id)),
      ownerId: node.id,
      isInherited: node.id !== partnerId,
    };
  }

  badRequest('No Flespi token is stored for this partner or any partner above it');
}
