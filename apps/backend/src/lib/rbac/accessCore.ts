import type { FastifyInstance, FastifyRequest } from 'fastify';
import { config } from '../../config/env.js';

/**
 * Roles that are never restricted by grants (full org visibility).
 *
 * Exported for the maintenance reminders, which resolve access for a whole
 * organisation in one batch from a timer rather than per request, and must
 * draw the line where the request path does.
 */
export const UNRESTRICTED_ROLES = ['ADMIN', 'SUPER_ADMIN', 'MANAGER'] as const;

/**
 * What a plain USER holding no grants at all can see.
 *
 * `none` is the default and the correct posture. `organization` restores the
 * old behaviour and exists only so an existing deployment can upgrade without
 * locking its people out on the same afternoon: set it, hand out grants, then
 * remove it. It is deliberately not called something reassuring. Exported so
 * the maintenance reminders honour it too: a person who can see the truck on
 * screen should hear that it is overdue.
 */
export function ungrantedUsersSeeWholeOrganisation(): boolean {
  return config.RBAC_UNGRANTED_USER_ACCESS === 'organization';
}

// Per-request memoization keys (cached on the request object).
export const VEHICLE_IDS_CACHE = Symbol('rbac:accessibleVehicleIds');
export const GROUP_IDS_CACHE = Symbol('rbac:accessibleGroupIds');

/** The fields the rules read: a request, or a scheduled report's owner with no request. */
export type AccessSubject = Pick<FastifyRequest, 'role' | 'organizationId' | 'userId'>;
export type AccessDb = Pick<FastifyInstance, 'prisma'>;

export type RbacRequest = AccessSubject & {
  [VEHICLE_IDS_CACHE]?: { value: string[] | null };
  [GROUP_IDS_CACHE]?: { value: string[] | null };
};

export function isUnrestrictedRole(role: string | undefined): boolean {
  return role !== undefined && (UNRESTRICTED_ROLES as readonly string[]).includes(role);
}
