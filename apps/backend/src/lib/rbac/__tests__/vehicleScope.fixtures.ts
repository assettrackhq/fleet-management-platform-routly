import type { FastifyInstance, FastifyRequest } from 'fastify';
import { vi } from 'vitest';
import type { resolveVehicleScope } from '../vehicleScope.js';

/**
 * A small fake organisation behind a Prisma stand-in that understands exactly
 * the filters the scope reads, so the real `accessControl` and `vehicleScope`
 * code runs end to end:
 *
 *   org-1:  g-root ── g-east ── g-east-depot     g-west
 *           v1 (g-east-depot)  v2 (g-east)  v3 (g-west)  v4 (no group, open assignment to d1)
 *           v5 (g-root, open assignment to d2)
 *   org-2:  v9 (g-foreign)
 */
interface FakeVehicle {
  id: string;
  organizationId: string;
  groupId: string | null;
  openAssignmentTo?: string;
}

const VEHICLES: FakeVehicle[] = [
  { id: 'v1', organizationId: 'org-1', groupId: 'g-east-depot' },
  { id: 'v2', organizationId: 'org-1', groupId: 'g-east' },
  { id: 'v3', organizationId: 'org-1', groupId: 'g-west' },
  { id: 'v4', organizationId: 'org-1', groupId: null, openAssignmentTo: 'd1' },
  { id: 'v5', organizationId: 'org-1', groupId: 'g-root', openAssignmentTo: 'd2' },
  { id: 'v9', organizationId: 'org-2', groupId: 'g-foreign' },
];
const GROUPS = [
  { id: 'g-root', parentId: null, organizationId: 'org-1' },
  { id: 'g-east', parentId: 'g-root', organizationId: 'org-1' },
  { id: 'g-east-depot', parentId: 'g-east', organizationId: 'org-1' },
  { id: 'g-west', parentId: null, organizationId: 'org-1' },
  { id: 'g-foreign', parentId: null, organizationId: 'org-2' },
];

type Where = Record<string, unknown>;
const inList = (clause: unknown, value: unknown) =>
  clause === undefined || ((clause as { in: unknown[] }).in ?? []).includes(value);

/** The vehicle filters the scope builds: `id`, `groupId`, `organizationId`, and `drivenBy`. */
function matches(vehicle: FakeVehicle, where: Where): boolean {
  if (where.organizationId && where.organizationId !== vehicle.organizationId) return false;
  if (!inList(where.id, vehicle.id)) return false;
  if (!inList(where.groupId, vehicle.groupId)) return false;
  const driven = (where as { driverAssignments?: { some: { driverId: string } } })
    .driverAssignments;
  if (driven) return vehicle.openAssignmentTo === driven.some.driverId;
  return true;
}

export function makeCtx(opts: {
  role?: string;
  organizationId?: string | undefined;
  vehicleGrants?: string[];
  groupGrants?: string[];
}): { fastify: FastifyInstance; request: FastifyRequest } {
  const { role = 'USER', vehicleGrants = [], groupGrants = [] } = opts;
  const organizationId = 'organizationId' in opts ? opts.organizationId : 'org-1';
  const prisma = {
    userVehicleGrant: {
      findMany: vi.fn().mockResolvedValue(vehicleGrants.map((vehicleId) => ({ vehicleId }))),
    },
    userGroupGrant: {
      findMany: vi.fn().mockResolvedValue(groupGrants.map((groupId) => ({ groupId }))),
    },
    group: {
      findMany: vi.fn(
        async ({ where }: { where: { organizationId: string; parentId: { in: string[] } } }) =>
          GROUPS.filter(
            (group) =>
              group.organizationId === where.organizationId &&
              group.parentId !== null &&
              where.parentId.in.includes(group.parentId)
          ).map(({ id }) => ({ id }))
      ),
    },
    vehicle: {
      findMany: vi.fn(async ({ where }: { where: Where }) =>
        VEHICLES.filter((vehicle) => matches(vehicle, where)).map(({ id }) => ({ id }))
      ),
    },
  };
  return {
    fastify: { prisma } as unknown as FastifyInstance,
    request: { role, organizationId, userId: 'user-1' } as unknown as FastifyRequest,
  };
}

export const sorted = (scope: Awaited<ReturnType<typeof resolveVehicleScope>>) =>
  scope.kind === 'ids' ? { kind: 'ids', ids: [...scope.ids].sort() } : scope;
