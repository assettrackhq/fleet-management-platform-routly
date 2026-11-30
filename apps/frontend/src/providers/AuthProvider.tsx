import { type ReactNode, useCallback, useEffect, useMemo, useRef } from 'react';
import { toast } from 'sonner';
import { AuthContext, type AuthContextValue } from '@/hooks/useAuth';
import i18n from '@/i18n';
import { setUnauthorizedHandler } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { isMockAuth, MOCK_AUTH_USER, type StaticAuthUser } from '@/lib/authMode';

/**
 * Authentication provider backed by Better Auth (email + password).
 *
 * Sign-up is invite-only (disabled in the Better Auth server); users are
 * created by admins. `getAccessToken` returns the session token so the API
 * client can send it as `Authorization: Bearer <token>`.
 *
 * The token comes from the session this provider already subscribes to, not
 * from `getSession()` — a network round trip — because the API client asks
 * for a token before *every* request: each screen would fetch the session once
 * per API call it made, six `/auth/get-session` requests to draw the fleet map,
 * five of them redundant, and enough of them to trip Better Auth's rate limit.
 *
 * WHEN THE IDENTITY IS HANDED OVER INSTEAD
 *
 * Two builds know who they are before they render anything. `VITE_DISABLE_AUTH`
 * names an identity the backend is told to assume, and the public demo is one
 * seeded company with no auth server behind it at all. Asking Better Auth
 * anyway would cost the demo: the session is the first request the
 * app makes, it is the one most likely to be in flight before the mock layer is
 * carrying requests, and a session that comes back empty renders the sign-in
 * form, so opening the demo would show a login screen that a reload fixes.
 *
 * So neither asks. `isMockAuth` is a module constant and `demoUser` is resolved
 * before `createRoot`, so which provider runs is decided once and the two never
 * swap under React.
 */
export function AuthProvider({ children, demoUser }: AuthProviderProps) {
  const fixed = isMockAuth ? MOCK_AUTH_USER : demoUser;

  return fixed ? (
    <StaticAuthProvider user={fixed}>{children}</StaticAuthProvider>
  ) : (
    <SessionAuthProvider>{children}</SessionAuthProvider>
  );
}

interface AuthProviderProps {
  children: ReactNode;
  /** Set only by the demo build, from the seeded fleet's own admin. */
  demoUser?: StaticAuthUser;
}

/**
 * Signed in from the first render, with nothing to wait on.
 *
 * `logout` is deliberately empty rather than missing. Neither build has a
 * session to end — the demo would be handed the same seeded one straight back —
 * and a menu item that throws is worse than one that does nothing.
 */
function StaticAuthProvider({ children, user }: { children: ReactNode; user: StaticAuthUser }) {
  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: true,
      isLoading: false,
      user: {
        name: user.name,
        email: user.email,
        picture: user.image,
        sub: user.id,
      },
      login: async () => {},
      logout: async () => {},
      getAccessToken: async () => '',
    }),
    [user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function SessionAuthProvider({ children }: { children: ReactNode }) {
  const { data, isPending, error, refetch } = authClient.useSession();
  const sessionUser = data?.user;

  // Read through a ref so `getAccessToken` keeps a stable identity: it is
  // handed to the API client once, at startup.
  //
  // Written in an effect, not during render. React may render a tree and throw
  // it away; a render that mutates a ref has already changed the world by the
  // time that happens, and the value left behind belongs to a render nobody
  // saw. The API client reads this lazily, per request, so a commit is soon
  // enough — and while the session is still pending there is no token to hold.
  const tokenRef = useRef('');
  const token = data?.session?.token ?? '';
  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const login = useCallback(async (email: string, password: string) => {
    const { error: signInError } = await authClient.signIn.email({ email, password });
    if (signInError) {
      throw new Error(signInError.message || i18n.t('auth.failed'));
    }
  }, []);

  const logout = useCallback(async () => {
    const { error: signOutError } = await authClient.signOut();
    if (signOutError) {
      throw new Error(signOutError.message || i18n.t('auth.signOutFailed'));
    }
  }, []);

  // The API answered 401 while this provider believed it was signed in. Ask the
  // auth server before believing it: only "no session" is an expiry. An answer
  // that could not be had (network down) leaves the person where they are, and
  // a session that is still good means the 401 was about something else.
  useEffect(() => {
    let asking = false;
    setUnauthorizedHandler(() => {
      if (asking || !tokenRef.current) return;
      asking = true;
      authClient
        .getSession()
        .then(async ({ data: current, error: sessionError }) => {
          if (current || sessionError) return;
          toast.error(i18n.t('auth.sessionExpired'), { id: 'session-expired' });
          // Clears the session this provider subscribes to, which is what
          // sends `ProtectedRoute` back to the sign-in view.
          await refetch();
        })
        .catch(() => {})
        .finally(() => {
          asking = false;
        });
    });
    return () => setUnauthorizedHandler(null);
  }, [refetch]);

  const retry = useCallback(() => void refetch(), [refetch]);

  const getAccessToken = useCallback(async () => tokenRef.current, []);

  const value: AuthContextValue = useMemo(
    () => ({
      isAuthenticated: !!sessionUser,
      isLoading: isPending,
      user: sessionUser
        ? {
            name: sessionUser.name ?? undefined,
            email: sessionUser.email ?? undefined,
            picture: sessionUser.image ?? undefined,
            sub: sessionUser.id,
          }
        : undefined,
      // A 401 from the session endpoint is an answer ("nobody"), not a failure.
      error:
        error && error.status !== 401
          ? new Error(error.message || i18n.t('auth.serverUnreachable'))
          : undefined,
      retry,
      login,
      logout,
      getAccessToken,
    }),
    [sessionUser, isPending, error, retry, login, logout, getAccessToken]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
