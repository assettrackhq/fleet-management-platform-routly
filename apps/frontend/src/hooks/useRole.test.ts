// @vitest-environment jsdom
import type { UserRole } from '@routly/shared';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useRole } from './useRole';

/**
 * Roles are ordered, and the questions screens ask are floors: "may this person
 * change fleet-wide settings" is `isAtLeast('ADMIN')`, not a list of the two
 * roles that happen to qualify today. Four settings components each carried
 * their own copy of that list, which is the drift this replaces.
 */

const profile = vi.fn();
vi.mock('./useUserPreferences', () => ({
  useUserProfile: () => profile(),
}));

function withRole(role: UserRole | undefined, isLoading = false) {
  profile.mockReturnValue({ data: role ? { role } : undefined, isLoading });
  return renderHook(() => useRole()).result.current;
}

describe('useRole', () => {
  it('treats a floor as a floor, not a list', () => {
    expect(withRole('SUPER_ADMIN').isAtLeast('ADMIN')).toBe(true);
    expect(withRole('ADMIN').isAtLeast('ADMIN')).toBe(true);
    expect(withRole('MANAGER').isAtLeast('ADMIN')).toBe(false);
    expect(withRole('USER').isAtLeast('MANAGER')).toBe(false);
  });

  it('answers the two questions screens actually ask', () => {
    expect(withRole('SUPER_ADMIN')).toMatchObject({ isAdmin: true, isSuperAdmin: true });
    expect(withRole('ADMIN')).toMatchObject({ isAdmin: true, isSuperAdmin: false });
    expect(withRole('MANAGER')).toMatchObject({ isAdmin: false, isSuperAdmin: false });
  });

  it('grants nothing while the profile is still loading', () => {
    // Answering true here would flash an admin control at everybody.
    const state = withRole(undefined, true);
    expect(state.isAdmin).toBe(false);
    expect(state.isAtLeast('USER')).toBe(false);
    expect(state.isLoading).toBe(true);
  });

  it('grants nothing when the profile has no role', () => {
    expect(withRole(undefined).isAtLeast('USER')).toBe(false);
  });
});
