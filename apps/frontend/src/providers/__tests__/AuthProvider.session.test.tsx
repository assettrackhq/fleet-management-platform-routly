import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '@/hooks/useAuth';
import { AuthProvider } from '../AuthProvider';

/**
 * What the provider does once it has a session and the world disagrees: the API
 * answers 401, the auth server stops answering, or signing out fails. Each of
 * these used to leave the person in front of a screen that explained nothing.
 */

const refetch = vi.fn(async () => {});
const getSession = vi.fn();
const signOut = vi.fn();
const useSession = vi.fn();
vi.mock('@/lib/auth-client', () => ({
  authClient: {
    useSession: () => useSession(),
    getSession: () => getSession(),
    signIn: { email: vi.fn() },
    signOut: () => signOut(),
  },
}));

// The 401 arrives through the API client; here it is whatever was registered.
let unauthorized: (() => void) | null = null;
vi.mock('@/lib/api', () => ({
  setUnauthorizedHandler: (handler: (() => void) | null) => {
    unauthorized = handler;
  },
}));

const toastError = vi.fn();
vi.mock('sonner', () => ({ toast: { error: (...args: unknown[]) => toastError(...args) } }));
vi.mock('@/i18n', () => ({ default: { t: (key: string) => key } }));

const SIGNED_IN = {
  data: { user: { id: 'u1', name: 'Ann', email: 'ann@example.com' }, session: { token: 'tok' } },
  isPending: false,
  error: null,
  refetch,
};

let logoutResult: Promise<void> | undefined;
function Probe() {
  const { isAuthenticated, error, logout } = useAuth();
  return (
    <>
      <output>
        {String(isAuthenticated)}/{error?.message ?? '-'}
      </output>
      <button
        type="button"
        onClick={() => {
          logoutResult = logout();
          logoutResult.catch(() => {});
        }}
      >
        out
      </button>
    </>
  );
}

function mount() {
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  unauthorized = null;
  useSession.mockReturnValue(SIGNED_IN);
});

describe('a 401 from the API', () => {
  it('ends the session and says why when the auth server has none', async () => {
    getSession.mockResolvedValue({ data: null, error: null });
    mount();

    unauthorized?.();
    // A screen fires several requests at once; they are one expiry, not five.
    unauthorized?.();

    await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1));
    expect(getSession).toHaveBeenCalledTimes(1);
    expect(toastError).toHaveBeenCalledWith('auth.sessionExpired', { id: 'session-expired' });
  });

  it('changes nothing when the session is still good', async () => {
    getSession.mockResolvedValue({ data: SIGNED_IN.data, error: null });
    mount();

    unauthorized?.();

    await waitFor(() => expect(getSession).toHaveBeenCalled());
    expect(toastError).not.toHaveBeenCalled();
    expect(refetch).not.toHaveBeenCalled();
  });

  it('does not call a network failure an expired session', async () => {
    getSession.mockRejectedValue(new TypeError('Failed to fetch'));
    mount();

    unauthorized?.();

    await waitFor(() => expect(getSession).toHaveBeenCalled());
    expect(toastError).not.toHaveBeenCalled();
    expect(refetch).not.toHaveBeenCalled();
  });

  it('is ignored when nobody is signed in', () => {
    useSession.mockReturnValue({ data: null, isPending: false, error: null, refetch });
    mount();

    unauthorized?.();

    expect(getSession).not.toHaveBeenCalled();
  });
});

describe('a session request that failed', () => {
  it('is reported as an error, with a translated message when there is none', () => {
    useSession.mockReturnValue({ data: null, isPending: false, error: { message: '' }, refetch });
    mount();

    expect(screen.getByRole('status').textContent).toBe('false/auth.serverUnreachable');
  });

  it('is not an error when the answer was 401', () => {
    useSession.mockReturnValue({
      data: null,
      isPending: false,
      error: { status: 401, message: 'Unauthorized' },
      refetch,
    });
    mount();

    expect(screen.getByRole('status').textContent).toBe('false/-');
  });
});

describe('signing out', () => {
  it('rejects when the auth server refused, so the caller can say so', async () => {
    signOut.mockResolvedValue({ error: { message: '' } });
    mount();

    screen.getByRole('button', { name: 'out' }).click();

    await expect(logoutResult).rejects.toThrow('auth.signOutFailed');
  });
});
