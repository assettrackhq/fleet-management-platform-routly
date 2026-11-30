import {
  type AccessDb,
  type AccessSubject,
  GROUP_IDS_CACHE,
  isUnrestrictedRole,
  type RbacRequest,
  ungrantedUsersSeeWholeOrganisation,
} from './accessCore.js';

/** Max depth for walking the group hierarchy (guards against cycles). */
const MAX_GROUP_DEPTH = 10;

/**
 * Resolve the set of group ids a user can access: their granted groups plus
 * all descendant groups (depth-limited). Org-scoped.
 *
 * Returns `null` for unrestricted roles. Returns a concrete `string[]`
 * (possibly empty) for a USER — including the empty array for a USER who holds
 * no grants at all.
 */
export async function getAccessibleGroupIds(
  fastify: AccessDb,
  request: AccessSubject
): Promise<string[] | null> {
  const req = request as RbacRequest;
  if (req[GROUP_IDS_CACHE]) return req[GROUP_IDS_CACHE]!.value;

  const value = await computeAccessibleGroupIds(fastify, request);
  req[GROUP_IDS_CACHE] = { value };
  return value;
}

async function computeAccessibleGroupIds(
  fastify: AccessDb,
  request: AccessSubject
): Promise<string[] | null> {
  if (isUnrestrictedRole(request.role)) return null;

  const organizationId = request.organizationId;
  const userId = request.userId;
  // No tenant/user context → fall back to "no restriction" (org scoping still applies elsewhere).
  if (!organizationId || !userId) return null;

  const [vehicleGrants, groupGrants] = await Promise.all([
    fastify.prisma.userVehicleGrant.findMany({
      where: { userId, organizationId },
      select: { vehicleId: true },
    }),
    fastify.prisma.userGroupGrant.findMany({
      where: { userId, organizationId },
      select: { groupId: true },
    }),
  ]);

  // Zero grants → zero access, unless an operator has opted back into the old
  // behaviour while migrating.
  if (vehicleGrants.length === 0 && groupGrants.length === 0) {
    return ungrantedUsersSeeWholeOrganisation() ? null : [];
  }

  const grantedGroupIds = groupGrants.map((g) => g.groupId);
  if (grantedGroupIds.length === 0) return [];

  return expandGroupDescendants(fastify, organizationId, grantedGroupIds);
}

/**
 * BFS over the group tree (org-scoped) to collect the given groups and all
 * their descendants, depth-limited to avoid cycles / runaway recursion.
 *
 * Exported because filtering a fleet by group means the same thing as granting
 * access to one: picking a parent has to include everything under it, or a
 * depot with its trucks split across two sub-groups reads as half empty.
 */
export async function expandGroupDescendants(
  fastify: AccessDb,
  organizationId: string,
  rootGroupIds: string[]
): Promise<string[]> {
  const accessible = new Set<string>(rootGroupIds);
  let frontier = [...rootGroupIds];
  let depth = 0;

  while (frontier.length > 0 && depth < MAX_GROUP_DEPTH) {
    const children = await fastify.prisma.group.findMany({
      where: { organizationId, parentId: { in: frontier } },
      select: { id: true },
    });

    const next: string[] = [];
    for (const child of children) {
      if (!accessible.has(child.id)) {
        accessible.add(child.id);
        next.push(child.id);
      }
    }
    frontier = next;
    depth += 1;
  }

  return [...accessible];
}
