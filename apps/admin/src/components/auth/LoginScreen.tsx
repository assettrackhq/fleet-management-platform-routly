import {
  Button,
  Card,
  cn,
  Input,
  Label,
  Logo,
  MIN_PASSWORD_LENGTH,
  validateEmail,
  validatePassword,
} from '@routly/ui';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { AmbientBackdrop, LoginCardHeader } from './LoginParts';

/**
 * Sign-in for the admin console, composed exactly as the product's is: the same
 * ambient backdrop, the same brand header, the same rounded card, the same
 * fields and the same reveal button.
 *
 * It had been a 384px box with 44px inputs and a 6px radius while the product
 * used a 28px card with 48px inputs and a 16px radius — the sort of difference
 * nobody can name and everybody notices. The two are separate applications, so
 * the shared package carries what can be shared (the components, the field
 * styling, the validation floors) and this file repeats the composition.
 *
 * The copy is English rather than translated: the console has no i18n, and one
 * untranslated string is better than a translation layer nobody maintains.
 */

/** `Input` frames itself on `focus-visible`, so the invalid colours have to as well. */
const INVALID =
  'border-destructive focus-visible:border-destructive focus-visible:ring-destructive/25';

export function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState({ email: false, password: false });
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const emailFailure = validateEmail(email);
  const emailError =
    emailFailure === 'required'
      ? 'Enter your email'
      : emailFailure === 'invalid'
        ? 'That does not look like an email address'
        : null;
  const passwordFailure = validatePassword(password);
  const passwordError =
    passwordFailure === 'required'
      ? 'Enter your password'
      : passwordFailure === 'too-short'
        ? `Passwords are at least ${MIN_PASSWORD_LENGTH} characters`
        : null;

  const showEmailError = touched.email && emailError;
  const showPasswordError = touched.password && passwordError;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTouched({ email: true, password: true });
    if (emailError || passwordError) return;

    setErrorMsg(null);
    setBusy(true);
    try {
      await login(email.trim(), password);
    } catch (caught) {
      setErrorMsg(caught instanceof Error ? caught.message : 'Could not sign in');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-y-auto bg-background text-foreground">
      <h1 className="sr-only">Sign in to the Routly admin console</h1>
      <AmbientBackdrop />

      <div className="relative mx-auto flex min-h-screen w-full max-w-2xl flex-col px-4 py-6 sm:px-6">
        <div className="flex items-center gap-2.5 pb-6">
          <Logo size="lg" />
          <span className="text-lg font-bold text-foreground">Routly</span>
        </div>

        <div className="flex flex-1 items-center">
          <Card className="w-full gap-0 overflow-hidden">
            <LoginCardHeader />

            <div className="space-y-6 px-6 py-6 sm:px-8">
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                    aria-invalid={showEmailError ? true : undefined}
                    aria-describedby={showEmailError ? 'email-error' : undefined}
                    className={cn('h-control-lg', showEmailError && INVALID)}
                    placeholder="you@company.com"
                  />
                  {showEmailError ? (
                    <p id="email-error" className="text-xs text-destructive">
                      {emailError}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={revealed ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
                      aria-invalid={showPasswordError ? true : undefined}
                      aria-describedby={showPasswordError ? 'password-error' : undefined}
                      className={cn('h-control-lg pr-12', showPasswordError && INVALID)}
                      placeholder="••••••••"
                    />
                    {/*
                      `type="button"`, or it submits the form on the first click.
                      Not disabled while signing in either: the one moment you
                      most want to check what you typed is after it was refused.
                    */}
                    <button
                      type="button"
                      onClick={() => setRevealed((shown) => !shown)}
                      aria-label={revealed ? 'Hide password' : 'Show password'}
                      aria-pressed={revealed}
                      className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {showPasswordError ? (
                    <p id="password-error" className="text-xs text-destructive">
                      {passwordError}
                    </p>
                  ) : null}
                </div>

                {errorMsg ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                ) : null}

                <Button className="w-full" size="lg" type="submit" disabled={busy}>
                  {busy ? <Loader2 className="animate-spin" /> : null}
                  {busy ? 'Signing in…' : 'Sign in'}
                  {busy ? null : <ArrowRight />}
                </Button>
              </form>

              <p className="text-xs leading-relaxed text-muted-foreground">
                The console is limited to super administrators. Accounts are created by another
                administrator — there is no sign-up.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
