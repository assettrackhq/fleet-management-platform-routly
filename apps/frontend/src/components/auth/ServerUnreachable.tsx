import { Button, ErrorState } from '@routly/ui';
import { useTranslation } from 'react-i18next';

interface ServerUnreachableProps {
  onRetry?: () => void;
}

/**
 * The session request itself failed: the backend is down, or `VITE_API_URL`
 * points somewhere that is not it. Shown instead of the sign-in form, which
 * would only fail the same way one step later and blame the password.
 */
export function ServerUnreachable({ onRetry }: ServerUnreachableProps) {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <ErrorState
        className="w-full max-w-md"
        title={t('auth.serverUnreachable')}
        message={t('auth.serverUnreachableHint')}
        action={
          <Button
            variant="outline"
            className="min-h-11"
            onClick={onRetry ?? (() => window.location.reload())}
          >
            {t('common.retry')}
          </Button>
        }
      />
    </div>
  );
}
