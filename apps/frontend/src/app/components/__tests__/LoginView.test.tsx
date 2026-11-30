// The demo backend this screen fetches from; see vitest.setup.ts.
import '@routly/mocks/node';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginView } from '@/components/auth/LoginView';

/**
 * The sign-in form is the one screen every user meets, and the one place a
 * mistake is invisible: a form that silently does nothing on submit looks
 * identical to a slow network.
 */

const login = vi.fn();

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ login, isLoading: false }),
}));

// The preview panel animates and pulls in imagery; none of it is under test.
vi.mock('@/components/auth/LoginPreviewPanel', () => ({ LoginPreviewPanel: () => null }));
vi.mock('@/components/layout/LanguageSwitcher', () => ({
  LanguageSwitcher: () => null,
}));

// `t` returns the key, so assertions name the key rather than a translation
// that either locale is free to reword.
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

/**
 * The page asks which sign-in methods the deployment offers, so it needs a
 * query client the same way it has one in the app. The request fails in jsdom
 * and the hook falls back to password-only, which is what these tests are
 * about — `retry: false` so the failure is immediate rather than a backoff
 * that outlives the test.
 */
function renderLogin() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <LoginView />
    </QueryClientProvider>
  );
}

const emailField = () => screen.getByLabelText('auth.email');
const passwordField = () => screen.getByLabelText('auth.password') as HTMLInputElement;
const toggle = () => screen.getByRole('button', { name: /auth\.(show|hide)Password/ });

beforeEach(() => {
  login.mockReset();
  login.mockResolvedValue(undefined);
});

describe('password reveal', () => {
  it('starts hidden', () => {
    renderLogin();
    expect(passwordField().type).toBe('password');
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
  });

  it('reveals and hides again', () => {
    renderLogin();
    fireEvent.click(toggle());
    expect(passwordField().type).toBe('text');
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(toggle());
    expect(passwordField().type).toBe('password');
  });

  it('does not submit the form', () => {
    // A bare <button> inside a <form> defaults to type="submit", which would
    // attempt a sign-in on the first click of the eye.
    renderLogin();
    fireEvent.change(emailField(), { target: { value: 'a@b.co' } });
    fireEvent.change(passwordField(), { target: { value: 'longenough' } });
    fireEvent.click(toggle());
    expect(login).not.toHaveBeenCalled();
  });
});

describe('validation', () => {
  it('says nothing while you are still typing', () => {
    renderLogin();
    fireEvent.change(emailField(), { target: { value: 'a' } });
    expect(screen.queryByText('auth.emailInvalid')).not.toBeInTheDocument();
  });

  it('complains once you leave the field', () => {
    renderLogin();
    fireEvent.change(emailField(), { target: { value: 'not-an-email' } });
    fireEvent.blur(emailField());
    expect(screen.getByText('auth.emailInvalid')).toBeInTheDocument();
  });

  it('asks for a password that the server would accept', () => {
    renderLogin();
    fireEvent.change(passwordField(), { target: { value: 'short' } });
    fireEvent.blur(passwordField());
    expect(screen.getByText('auth.passwordTooShort')).toBeInTheDocument();
  });

  it('marks the field invalid for assistive technology, not only in colour', () => {
    renderLogin();
    fireEvent.change(emailField(), { target: { value: 'nope' } });
    fireEvent.blur(emailField());
    expect(emailField()).toHaveAttribute('aria-invalid', 'true');
    expect(emailField()).toHaveAttribute('aria-describedby', 'email-error');
  });

  it('shows both problems when an empty form is submitted, and does not call login', () => {
    // Previously this relied on the browser's `required`, which does nothing
    // under test and shows a native bubble in the wrong style in a browser.
    renderLogin();
    fireEvent.click(screen.getByRole('button', { name: /auth\.submit/ }));

    expect(screen.getByText('auth.emailRequired')).toBeInTheDocument();
    expect(screen.getByText('auth.passwordRequired')).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it('signs in with a trimmed address once both fields are good', async () => {
    renderLogin();
    fireEvent.change(emailField(), { target: { value: '  dispatcher@example.com  ' } });
    fireEvent.change(passwordField(), { target: { value: 'correct-horse' } });
    fireEvent.click(screen.getByRole('button', { name: /auth\.submit/ }));

    expect(login).toHaveBeenCalledWith('dispatcher@example.com', 'correct-horse');
  });
});
