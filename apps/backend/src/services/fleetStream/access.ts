import type { FastifyInstance, FastifyRequest } from 'fastify';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';
import { effectiveRole } from '../apiKeys/index.js';

/** Who opened the socket, as the auth hook resolved them at the upgrade. */
export type StreamPrincipal = Pick<
  FastifyRequest,
  'userId' | 'organizationId' | 'role' | 'actorType' | 'apiKeyId'
>;

/** What the socket may hear now, or why it has to close. */
export type StreamAccess =
  | { ok: true; accessibleVehicleIds: string[] | null }
  | { ok: false; code: 4401 | 4403; reason: string };

/**
 * The socket's standing, read again from the database.
 *
 * The upgrade request answered once, hours ago: a person deactivated, banned,
 * moved to another organisation or demoted since — or the API key revoked —
 * must stop streaming without waiting for a reconnect. 4401 means the
 * credential no longer holds; 4403 that it holds, but not for this
 * organisation. Role changes only reshape the audience: a demoted ADMIN keeps
 * the socket but hears only their grants.
 *
 * A principal the auth hook did not resolve (SKIP_AUTH in development) has
 * nothing to re-read and keeps its upgrade role.
 */
export async function readStreamAccess(
  fastify: FastifyInstance,
  principal: StreamPrincipal
): Promise<StreamAccess> {
  const { organizationId, userId } = principal;
  let role = principal.role;

  if (principal.actorType && userId) {
    const user = await fastify.prisma.user.findUnique({
      where: { id: userId },
      select: {
        organizationId: true,
        role: true,
        archivedAt: true,
        banned: true,
        Organization: { select: { isActive: true } },
      },
    });
    if (!user || user.archivedAt !== null || user.banned || !user.Organization.isActive) {
      return { ok: false, code: 4401, reason: 'Access revoked' };
    }
    if (user.organizationId !== organizationId) {
      return { ok: false, code: 4403, reason: 'Not in this organisation' };
    }
    role = user.role;

    if (principal.actorType === 'API_KEY' && principal.apiKeyId) {
      const key = await fastify.prisma.apiKey.findUnique({
        where: { id: principal.apiKeyId },
        select: { role: true, revokedAt: true, expiresAt: true },
      });
      if (!key || key.revokedAt || (key.expiresAt && key.expiresAt.getTime() <= Date.now())) {
        return { ok: false, code: 4401, reason: 'Access revoked' };
      }
      role = effectiveRole(key.role, user.role);
    }
  }

  // A fresh subject, not the upgrade request: the request memoises its grant
  // answer for its own lifetime, which for a socket is hours.
  const accessibleVehicleIds = toVehicleIdFilter(
    await resolveVehicleScope(fastify, { organizationId, role, userId })
  );
  return { ok: true, accessibleVehicleIds };
}
