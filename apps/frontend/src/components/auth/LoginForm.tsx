import { FIELD, FIELD_INVALID, validateEmail, validatePassword } from '@routly/ui';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Label } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

export function LoginForm() {
  const { t } = useTranslation();
  const { login, isLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  /**
   * Which fields have been left, so a message appears when you move on rather
   * than while you are still typing the first character of your address.
   */
  const [touched, setTouched] = useState({ email: false, password: false });

  const emailFailure = validateEmail(email);
  const emailError =
    emailFailure === 'required'
      ? t('auth.emailRequired')
      : emailFailure === 'invalid'
        ? t('auth.emailInvalid')
        : null;

  const passwordFailure = validatePassword(password);
  const passwordError =
    passwordFailure === 'required'
      ? t('auth.passwordRequired')
      : passwordFailure === 'too-short'
        ? t('auth.passwordTooShort')
        : null;

  const showEmailError = touched.email && emailError;
  const showPasswordError = touched.password && passwordError;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    // Submitting marks everything touched, so pressing the button on an empty
    // form says what is wrong instead of doing nothing.
    if (emailError || passwordError) {
      setTouched({ email: true, password: true });
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('auth.failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const busy = submitting || isLoading;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email">{t('auth.email')}</Label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
          aria-invalid={showEmailError ? true : undefined}
          aria-describedby={showEmailError ? 'email-error' : undefined}
          className={cn(FIELD, showEmailError && FIELD_INVALID)}
          placeholder={t('common.emailPlaceholder')}
        />
        {showEmailError ? (
          <p id="email-error" className="text-xs text-destructive">
            {emailError}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">{t('auth.password')}</Label>
        <div className="relative">
          <input
            id="password"
            type={revealed ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
            aria-invalid={showPasswordError ? true : undefined}
            aria-describedby={showPasswordError ? 'password-error' : undefined}
            className={cn(FIELD, 'pr-12', showPasswordError && FIELD_INVALID)}
            placeholder="••••••••"
          />
          {/*
            `type="button"`, or it submits the form on the first click. Not
            disabled while signing in either: the one moment you most want to
            check what you typed is after it was refused.
          */}
          <button
            type="button"
            onClick={() => setRevealed((shown) => !shown)}
            aria-label={revealed ? t('auth.hidePassword') : t('auth.showPassword')}
            aria-pressed={revealed}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
          className="flex items-start gap-2 rounded-md border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      <Button
        className="flex h-12 w-full items-center justify-center gap-2"
        type="submit"
        disabled={busy}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {busy ? t('auth.submitting') : t('auth.submit')}
        {busy ? null : <ArrowRight className="h-4 w-4" />}
      </Button>
    </form>
  );
}
