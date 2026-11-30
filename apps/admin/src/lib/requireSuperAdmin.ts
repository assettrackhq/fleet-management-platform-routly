import { redirect } from '@tanstack/react-router';
import { request, sdk } from '@/lib/api';
import { queryClient } from '@/lib/queryClient';

export type MeProfile = Awaited<ReturnType<typeof ensureAdminProfile>>;

/**
 * The router-level gate: every console page refuses non-super-admins before
 * it renders, rather than rendering first and checking in the layout.
 *
 * Signed in as anything but a super admin goes to `/denied`. A failed lookup
 * returns null and leaves the answer to the layout, which knows whether a
 * session exists: signed out gets the sign-in screen, and a session the API
 * refuses (banned, inactive, no organization — all 401s) gets "Access check
 * failed" with a way out. Redirecting those to `/` would loop, because `/`
 * sends anyone with a session straight back here. A network blip must not
 * sign anyone out either.
 */
export function ensureAdminProfile() {
  return queryClient.query({
    queryKey: ['me'],
    queryFn: () => request(sdk.GET('/v1/users/me')),
    // No retry: a refusal must redirect now, and a blip is the layout's call.
    retry: false,
  });
}

export async function requireSuperAdmin() {
  let profile: MeProfile;
  try {
    profile = await ensureAdminProfile();
  } catch {
    return null;
  }
  if (profile.role !== 'SUPER_ADMIN') {
    throw redirect({ to: '/denied' });
  }
  return profile;
}
