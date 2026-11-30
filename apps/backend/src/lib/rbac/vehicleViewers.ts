import type { FastifyInstance } from 'fastify';
import { UNRESTRICTED_ROLES, ungrantedUsersSeeWholeOrganisation } from './accessControl.js';

/**
 * Which users may see each crossed vehicle, in one batch per organisation.
 *
 * Managers and admins are never restricted by grants; a plain USER sees a
 * vehicle through a direct grant or through a grant on its group (or an
 * ancestor's grant covering the group — the same descendant rule the
 * request path enforces, depth-limited the same way). A USER holding no grant
 * at all sees nothing, unless the deployment set
 * `RBAC_UNGRANTED_USER_ACCESS=organization` — then they see the whole fleet on
 * screen, and are told about the whole fleet here, the same as the request
 * path decides in `accessControl.ts`.
 */

const MAX_GROUP_DEPTH = 10;

interface CrossedVehicle {
  plan: { organizationId: string; vehicleId: string; Vehicle: { groupId: string | null } };
}

export async function viewersByVehicle(
  fastify: FastifyInstance,
  crossed: CrossedVehicle[]
): Promise<Map<string, Set<string>>> {
  const byVehicle = new Map<string, Set<string>>();
  const vehicleIds = [...new Set(crossed.map((row) => row.plan.vehicleId))];
  const groupOf = new Map(crossed.map((row) => [row.plan.vehicleId, row.plan.Vehicle.groupId]));
  const orgOf = new Map(crossed.map((row) => [row.plan.vehicleId, row.plan.organizationId]));
  const orgIds = [...new Set(crossed.map((row) => row.plan.organizationId))];
  const ungrantedSeeAll = ungrantedUsersSeeWholeOrganisation();

  const [users, vehicleGrants, groupGrants, groups, vehicles, anyVehicleGrant] = await Promise.all([
    fastify.prisma.user.findMany({
      where: { organizationId: { in: orgIds }, banned: { not: true } },
      select: { id: true, role: true, organizationId: true },
    }),
    fastify.prisma.userVehicleGrant.findMany({
      where: { organizationId: { in: orgIds }, vehicleId: { in: vehicleIds } },
      select: { userId: true, vehicleId: true },
    }),
    fastify.prisma.userGroupGrant.findMany({
      where: { organizationId: { in: orgIds } },
      select: { userId: true, groupId: true },
    }),
    fastify.prisma.group.findMany({
      where: { organizationId: { in: orgIds } },
      select: { id: true, parentId: true },
    }),
    fastify.prisma.vehicle.findMany({
      where: { id: { in: vehicleIds } },
      select: { id: true, groupId: true },
    }),
    // Only asked when it matters: "holds no grant at all" has to look past the
    // vehicles crossing today, or a driver granted one other van would read as
    // ungranted and be told about the whole fleet.
    ungrantedSeeAll
      ? fastify.prisma.userVehicleGrant.findMany({
          where: { organizationId: { in: orgIds } },
          select: { userId: true },
          distinct: ['userId'],
        })
      : Promise.resolve([]),
  ]);

  const childrenOf = new Map<string, string[]>();
  for (const group of groups) {
    if (group.parentId)
      childrenOf.set(group.parentId, [...(childrenOf.get(group.parentId) ?? []), group.id]);
  }
  const descendants = (root: string): Set<string> => {
    const seen = new Set<string>([root]);
    const queue = [root];
    for (let depth = 0; depth < MAX_GROUP_DEPTH && queue.length > 0; depth += 1) {
      const next: string[] = [];
      for (const id of queue) {
        for (const child of childrenOf.get(id) ?? []) {
          if (!seen.has(child)) {
            seen.add(child);
            next.push(child);
          }
        }
      }
      queue.splice(0, queue.length, ...next);
    }
    return seen;
  };

  const direct = new Map<string, Set<string>>();
  for (const grant of vehicleGrants) {
    const set = direct.get(grant.userId) ?? new Set<string>();
    set.add(grant.vehicleId);
    direct.set(grant.userId, set);
  }
  const groupCover = new Map<string, Set<string>>();
  for (const grant of groupGrants) {
    const set = groupCover.get(grant.userId) ?? new Set<string>();
    for (const id of descendants(grant.groupId)) set.add(id);
    groupCover.set(grant.userId, set);
  }
  const holdsAGrant = new Set([
    ...anyVehicleGrant.map((grant) => grant.userId),
    ...vehicleGrants.map((grant) => grant.userId),
    ...groupGrants.map((grant) => grant.userId),
  ]);
  const vehicleGroup = new Map(vehicles.map((v) => [v.id, v.groupId] as const));
  for (const [vehicleId, groupId] of groupOf) {
    if (groupId && !vehicleGroup.has(vehicleId)) vehicleGroup.set(vehicleId, groupId);
  }

  for (const vehicleId of vehicleIds) {
    const viewers = new Set<string>();
    const groupId = vehicleGroup.get(vehicleId) ?? null;
    for (const user of users) {
      // Users of every organisation in the batch are loaded together; one
      // never views another's vehicle, whatever the role.
      if (user.organizationId !== orgOf.get(vehicleId)) continue;
      if ((UNRESTRICTED_ROLES as readonly string[]).includes(user.role)) {
        viewers.add(user.id);
        continue;
      }
      if (ungrantedSeeAll && !holdsAGrant.has(user.id)) {
        viewers.add(user.id);
        continue;
      }
      if (direct.get(user.id)?.has(vehicleId)) {
        viewers.add(user.id);
        continue;
      }
      if (groupId && groupCover.get(user.id)?.has(groupId)) viewers.add(user.id);
    }
    byVehicle.set(vehicleId, viewers);
  }
  return byVehicle;
}
