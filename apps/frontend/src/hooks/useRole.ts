import type { UserRole } from '@routly/shared';
import { useMemo } from 'react';
import { useUserProfile } from './useUserPreferences';

/**
 * The signed-in user's role, and the questions screens actually ask of it.
 *
 * Four settings components each carried their own `const ROLE_SUPER_ADMIN =
 * 'SUPER_ADMIN'` and their own comparison, so the rule for "may this person
 * change fleet-wide settings" was written four times and could drift four
 * ways. The sidebar meanwhile checked nothing at all: a plain user saw Access
 * and Integrations and learned they were forbidden by clicking them.
 *
 * Roles are ordered, so a question is asked as a floor rather than a list —
 * `isAtLeast('ADMIN')` keeps working when a role is inserted between the
 * existing ones, where `role === 'ADMIN' || role === 'SUPER_ADMIN'` silently
 * stops covering the middle.
 *
 * This is a convenience for the interface, never a control. The backend guards
 * every one of these routes with `requireSuperAdmin` and friends; hiding a
 * control the server would refuse is courtesy, not security.
 */

/** Ascending, matching `UserRoleSchema` in `@routly/shared`. */
export const ROLE_RANK: Record<UserRole, number> = {
  USER: 0,
  MANAGER: 1,
  ADMIN: 2,
  SUPER_ADMIN: 3,
};

export interface RoleState {
  /** Undefined until the profile has loaded. */
  role: UserRole | undefined;
  isLoading: boolean;
  /** True when the role is known and sits at or above `minimum`. */
  isAtLeast: (minimum: UserRole) => boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
}

export function useRole(): RoleState {
  const { data, isLoading } = useUserProfile();
  const role = data?.role as UserRole | undefined;

  return useMemo(() => {
    const isAtLeast = (minimum: UserRole) =>
      role !== undefined && ROLE_RANK[role] >= ROLE_RANK[minimum];

    return {
      role,
      isLoading,
      isAtLeast,
      isAdmin: isAtLeast('ADMIN'),
      isSuperAdmin: isAtLeast('SUPER_ADMIN'),
    };
  }, [role, isLoading]);
}
