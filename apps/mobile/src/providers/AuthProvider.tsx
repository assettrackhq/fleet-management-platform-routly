import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { authClient } from '@/lib/auth';
import { demoUser, disableDemo, enableDemo, restoreDemo } from '@/mocks';
import { queryClient } from './QueryProvider';

/**
 * Who is signed in.
 *
 * Email and password against Routly's own backend, the same accounts the web
 * app uses. The previous version drove an Auth0 browser redirect that this
 * backend never issued tokens for, so the app could not get past its login
 * screen at all.
 *
 * Session state comes from Better Auth's own store, which keeps it in the
 * keychain and revalidates it, so there is no token bookkeeping here. The demo
 * is the one thing that does not: it has no session to validate, so it is a
 * flag this provider holds and `src/mocks` persists.
 */

interface AuthUser {
  id: string;
  email: string;
  name: string;
  image?: string | null;
}

interface AuthContextValue {
  isAuthenticated: boolean;
  isLoading: boolean;
  /** True while the app is answering its own requests from the seeded fleet. */
  isDemo: boolean;
  user: AuthUser | null;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signInAsDemo: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data, isPending, error } = authClient.useSession();
  // `null` until the stored choice has been read. Everything downstream waits
  // on `isLoading`, so no query fires at the network before the demo — if it is
  // on — has taken `fetch` over.
  const [isDemo, setIsDemo] = useState<boolean | null>(null);

  useEffect(() => {
    void restoreDemo().then(setIsDemo);
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const base = {
      async signInAsDemo() {
        await enableDemo();
        // The cache holds whatever the real backend last answered; leaving it
        // there would show one fleet's numbers over another fleet's map.
        queryClient.clear();
        setIsDemo(true);
      },
    };

    if (isDemo === null) {
      return {
        ...base,
        isAuthenticated: false,
        isLoading: true,
        isDemo: false,
        user: null,
        error: null,
        async signIn() {},
        async signOut() {},
      };
    }

    if (isDemo) {
      return {
        ...base,
        isAuthenticated: true,
        isLoading: false,
        isDemo: true,
        user: demoUser(),
        error: null,
        async signIn() {},
        async signOut() {
          await disableDemo();
          queryClient.clear();
          setIsDemo(false);
        },
      };
    }

    const sessionUser = data?.user;

    return {
      ...base,
      isAuthenticated: Boolean(sessionUser),
      isLoading: isPending,
      isDemo: false,
      user: sessionUser
        ? {
            id: sessionUser.id,
            email: sessionUser.email,
            name: sessionUser.name ?? sessionUser.email,
            image: sessionUser.image,
          }
        : null,
      error: error?.message ?? null,

      async signIn(email: string, password: string) {
        const { error: signInError } = await authClient.signIn.email({ email, password });
        if (signInError) {
          // Better Auth answers the same way for an unknown address and a wrong
          // password, deliberately; the message is passed through as it is.
          throw new Error(signInError.message || 'Could not sign in');
        }
      },

      async signOut() {
        await authClient.signOut();
      },
    };
  }, [data, isPending, error, isDemo]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
