import { RoutlyApiError } from '@routly/sdk';
import { isRedirect } from '@tanstack/react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { request, sdk } from '@/lib/api';
import { queryClient } from '@/lib/queryClient';
import { ensureAdminProfile, type MeProfile, requireSuperAdmin } from '@/lib/requireSuperAdmin';

vi.mock('@/lib/api', () => ({
  request: vi.fn(),
  sdk: { GET: vi.fn() },
}));

/**
 * The router-level gate every console page runs before it renders. A signed-in
 * non-super-admin must never reach a page component — the layout's own check
 * is the second gate, not the first.
 */
describe('requireSuperAdmin', () => {
  const me = (role: string) => ({
    id: 'u-1',
    email: 'boss@routly.app',
    name: 'Boss',
    role,
    organizationId: 'org-1',
  });

  beforeEach(() => {
    queryClient.clear();
    vi.mocked(sdk.GET).mockReturnValue({} as never);
  });

  it('lets a super admin through with the profile', async () => {
    vi.mocked(request).mockResolvedValue(me('SUPER_ADMIN'));

    const profile: MeProfile | null = await requireSuperAdmin();

    expect(profile?.role).toBe('SUPER_ADMIN');
  });

  it("caches the profile for the layout's own check", async () => {
    vi.mocked(request).mockResolvedValue(me('SUPER_ADMIN'));

    await requireSuperAdmin();
    const cached = await ensureAdminProfile();

    expect(cached.role).toBe('SUPER_ADMIN');
    expect(vi.mocked(request)).toHaveBeenCalledTimes(1);
  });

  it('sends a lesser role to /denied', async () => {
    vi.mocked(request).mockResolvedValue(me('ADMIN'));

    const failure = await requireSuperAdmin().catch((caught: unknown) => caught);

    expect(isRedirect(failure)).toBe(true);
    expect((failure as { options?: { to?: string } }).options?.to).toBe('/denied');
  });

  it.each([401, 403])('leaves a %i to the layout instead of redirecting', async (status) => {
    // The backend answers 401 for a live session it refuses (banned, inactive,
    // no organization). Sending that to `/` would loop: `/` sends anyone with
    // a session straight back here. The layout knows whether there is one.
    vi.mocked(request).mockRejectedValue(new RoutlyApiError({ title: 'Unauthorized' }, status));

    await expect(requireSuperAdmin()).resolves.toBeNull();
  });

  it("lets a transient failure through to the layout's own check", async () => {
    vi.mocked(request).mockRejectedValue(new RoutlyApiError({ title: 'Bad Gateway' }, 502));

    await expect(requireSuperAdmin()).resolves.toBeNull();
  });
});
