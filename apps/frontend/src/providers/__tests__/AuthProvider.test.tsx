import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useAuth } from '@/hooks/useAuth';
import { AuthProvider } from '../AuthProvider';

/**
 * The demo has no auth server, and the session used to be the first request it
 * made — so the one thing worth pinning down is that a build handed an identity
 * never asks for one. Anything less and the demo opens on the sign-in form
 * again the next time a request loses a race with the mock layer.
 */

const useSession = vi.fn(() => ({ data: undefined, isPending: true, error: null }));
vi.mock('@/lib/auth-client', () => ({
  authClient: {
    useSession: () => useSession(),
    signIn: { email: vi.fn() },
    signOut: vi.fn(),
  },
}));

const DEMO = {
  id: 'usr_demo_admin',
  name: 'Demo Admin',
  email: 'demo@routly.app',
  image: '/a.svg',
};

function Probe() {
  const { isAuthenticated, isLoading, user } = useAuth();
  return (
    <output>
      {String(isAuthenticated)}/{String(isLoading)}/{user?.name ?? '-'}/{user?.picture ?? '-'}
    </output>
  );
}

const state = (demoUser?: typeof DEMO) => {
  render(
    <AuthProvider demoUser={demoUser}>
      <Probe />
    </AuthProvider>
  );
  return screen.getByRole('status').textContent;
};

describe('AuthProvider', () => {
  it('is signed in on the first render when the demo hands it an identity', () => {
    expect(state(DEMO)).toBe('true/false/Demo Admin//a.svg');
    expect(useSession).not.toHaveBeenCalled();
  });

  it('asks Better Auth when nobody hands it one', () => {
    expect(state()).toBe('false/true/-/-');
    expect(useSession).toHaveBeenCalled();
  });
});
