import type { FastifyInstance } from 'fastify';
import { hashApiKey, hashesMatch } from './token.js';

/**
 * Turning a token on a request into the identity it stands for.
 *
 * The lookup is by hash, which is the table's unique column, so this is one
 * indexed read per request and nothing else. `hashesMatch` then compares the
 * stored digest to the computed one in constant time — belt and braces, since
 * the equality that found the row already happened in the database, but a
 * future change to that query should not quietly reintroduce a timing signal.
 */

export interface ResolvedApiKey {
  id: string;
  name: string;
  organizationId: string;
  role: string;
  createdById: string;
  /** What the key is trusted with, on top of its role. */
  scopes: readonly string[];
}

/**
 * How long a key may go without its `lastUsedAt` being written.
 *
 * "When was this key last used" is a question asked when someone is deciding
 * whether to revoke it, and a minute's resolution answers it. A write per
 * request would answer it to the millisecond and turn every read-only API call
 * into a write — on the hot path of exactly the integrations this feature is
 * for.
 */
const TOUCH_INTERVAL_MS = 60_000;

/**
 * Note: per process. Two backend instances each write once a minute rather
 * than the pair writing once between them, which is the right trade at this
 * size; moving the stamp to Redis is the upgrade if it ever is not.
 */
const lastTouched = new Map<string, number>();

const ROLE_RANK: Record<string, number> = { USER: 0, MANAGER: 1, ADMIN: 2, SUPER_ADMIN: 3 };

/**
 * The role a key acts with: the one it was issued with, or its creator's role
 * today if that is lower. Issuing checks the key against the creator once; a
 * person demoted from ADMIN to USER afterwards must not keep ADMIN through a
 * key they made the week before. Never raised — promoting the creator does not
 * promote their keys.
 */
export function effectiveRole(keyRole: string, creatorRole: string): string {
  return (ROLE_RANK[creatorRole] ?? 0) < (ROLE_RANK[keyRole] ?? 0) ? creatorRole : keyRole;
}

export async function resolveApiKey(
  fastify: FastifyInstance,
  token: string
): Promise<ResolvedApiKey | null> {
  const hash = hashApiKey(token);

  const key = await fastify.prisma.apiKey.findUnique({
    where: { hash },
    select: {
      id: true,
      name: true,
      hash: true,
      organizationId: true,
      role: true,
      createdById: true,
      scopes: true,
      expiresAt: true,
      revokedAt: true,
      Organization: { select: { isActive: true } },
      createdBy: { select: { archivedAt: true, banned: true, role: true } },
    },
  });

  if (!key || !hashesMatch(key.hash, hash)) return null;
  if (key.revokedAt) return null;
  if (key.expiresAt && key.expiresAt.getTime() <= Date.now()) return null;
  // A key cannot outlive the standing of whoever holds it. Deactivating a
  // person or suspending a tenant has to close this door too, or the way back
  // in is a credential nobody remembers issuing.
  if (!key.Organization.isActive) return null;
  if (key.createdBy.banned || key.createdBy.archivedAt !== null) return null;

  touch(fastify, key.id);

  return {
    id: key.id,
    name: key.name,
    organizationId: key.organizationId,
    role: effectiveRole(key.role, key.createdBy.role),
    createdById: key.createdById,
    scopes: key.scopes,
  };
}

function touch(fastify: FastifyInstance, id: string): void {
  const now = Date.now();
  const previous = lastTouched.get(id) ?? 0;
  if (now - previous < TOUCH_INTERVAL_MS) return;
  lastTouched.set(id, now);

  // Not awaited, and it cannot fail the request: a missing usage stamp is a
  // worse record, not a broken call.
  void fastify.prisma.apiKey
    .update({ where: { id }, data: { lastUsedAt: new Date(now) } })
    .catch((error: unknown) => {
      fastify.log.warn({ err: error, apiKeyId: id }, 'Could not stamp API key usage');
    });
}

/** Test seam: the throttle is module state and a test needs it not to be. */
export function resetApiKeyUsageThrottle(): void {
  lastTouched.clear();
}
