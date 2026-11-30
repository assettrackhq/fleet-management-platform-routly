import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/hooks/useAuth';
import { ProtectedRoute } from '../ProtectedRoute';

/**
 * A backend that cannot be reached used to look exactly like being signed out:
 * the sign-in form, which then failed on submit. The first run of a new
 * installation with the wrong `VITE_API_URL` met this before anything else.
 */

vi.mock('@/components/auth/LoginCard', () => ({ LoginCard: () => <form aria-label="sign-in" /> }));
vi.mock('@/components/auth/LoginPreviewPanel', () => ({ LoginPreviewPanel: () => null }));
vi.mock('@/components/layout/LanguageSwitcher', () => ({ LanguageSwitcher: () => null }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

function renderWith(auth: Partial<AuthContextValue>) {
  const value: AuthContextValue = {
    isAuthenticated: false,
    isLoading: false,
    login: async () => {},
    logout: async () => {},
    getAccessToken: async () => '',
    ...auth,
  };
  return render(
    <AuthContext.Provider value={value}>
      <ProtectedRoute>
        <p>inside</p>
      </ProtectedRoute>
    </AuthContext.Provider>
  );
}

describe('ProtectedRoute', () => {
  it('says the server cannot be reached, and retries, when the session request failed', () => {
    const retry = vi.fn();
    renderWith({ error: new Error('Failed to fetch'), retry });

    expect(screen.getByText('auth.serverUnreachable')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'sign-in' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('shows the sign-in form to someone who is simply signed out', () => {
    renderWith({});

    expect(screen.getByRole('form', { name: 'sign-in' })).toBeInTheDocument();
    expect(screen.queryByText('auth.serverUnreachable')).not.toBeInTheDocument();
  });

  it('keeps a signed-in person inside when a later session check fails', () => {
    renderWith({ isAuthenticated: true, error: new Error('Failed to fetch') });

    expect(screen.getByText('inside')).toBeInTheDocument();
  });
});
