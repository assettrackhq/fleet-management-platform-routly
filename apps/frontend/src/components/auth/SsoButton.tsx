import { KeyRound, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { authClient } from '@/lib/auth-client';

interface SsoButtonProps {
  /** The provider id the server registered, POSTed straight back to it. */
  providerId: string;
  /** What the button says — the fleet names its own identity provider. */
  name: string;
}

/**
 * Sign in through the fleet's own identity provider.
 *
 * A generic OAuth provider goes out through the standard social sign-in
 * endpoint, so there is nothing here but a redirect. The page never comes back
 * on success — the browser leaves for the identity provider and returns to
 * `/dashboard` — so the spinner stays on rather than being cleared.
 */
export function SsoButton({ providerId, name }: SsoButtonProps) {
  const { t } = useTranslation();
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setError(null);
    setLeaving(true);
    try {
      await authClient.signIn.social({
        provider: providerId,
        callbackURL: `${window.location.origin}/dashboard`,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('auth.ssoFailed'));
      setLeaving(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-border" />
        <span className="text-muted-foreground text-xs">{t('auth.or')}</span>
        <span className="h-px flex-1 bg-border" />
      </div>

      <Button
        type="button"
        variant="outline"
        className="flex h-12 w-full items-center justify-center gap-2"
        onClick={start}
        disabled={leaving}
      >
        {leaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
        {t('auth.ssoSubmit', { name })}
      </Button>

      {error ? (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      ) : null}
    </div>
  );
}
