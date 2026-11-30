import { createContext, useContext } from 'react';

/**
 * Provider-agnostic authentication context.
 *
 * The single copy both web surfaces share. It is not copy-pasted between
 * the product and the admin console: the next contract change would land in one
 * and silently miss the other. Each app keeps its own provider (sessions,
 * demo and mock identities differ) but imports the context from here.
 */
export interface AuthContextValue {
  isAuthenticated: boolean;
  isLoading: boolean;
  user?: {
    name?: string;
    email?: string;
    picture?: string;
    sub?: string;
  };
  error?: Error;
  /** Ask for the session again, after `error`. Absent where there is no session to ask for. */
  retry?: () => void;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  getAccessToken: () => Promise<string>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Hook to access the current auth state.
 * Must be used within an AuthProvider.
 */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
