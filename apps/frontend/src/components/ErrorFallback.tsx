import { Button } from '@/components/ui';
import i18n from '@/i18n';
import { cn } from '@/lib/utils';

interface ErrorFallbackProps {
  error?: unknown;
  /** The top-level boundary fills the screen; inside the app shell it fills the content area. */
  className?: string;
}

/**
 * What a render error looks like, wherever it was caught: by the top-level
 * `ErrorBoundary`, or by the router's own boundary around a route, which sits
 * closer to the failure and would otherwise answer with its English default.
 *
 * Both buttons load a fresh document. A boundary that only cleared its state
 * would re-render the same tree into the same error.
 */
export function ErrorFallback({ error, className }: ErrorFallbackProps) {
  return (
    <div className={cn('flex items-center justify-center bg-background p-4', className)}>
      <div className="max-w-md w-full text-center space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-foreground">
            {i18n.t('common.somethingWentWrong')}
          </h1>
          <p className="text-muted-foreground">{i18n.t('common.unexpectedError')}</p>
        </div>

        {import.meta.env.DEV && error instanceof Error && (
          <div className="bg-destructive/10 border border-destructive/20 rounded-md p-4 text-left">
            <p className="font-mono text-sm text-destructive break-all">{error.message}</p>
          </div>
        )}

        <div className="flex gap-3 justify-center">
          <Button
            variant="outline"
            onClick={() => {
              window.location.href = '/';
            }}
          >
            {i18n.t('common.goHome')}
          </Button>
          <Button onClick={() => window.location.reload()}>{i18n.t('common.reloadPage')}</Button>
        </div>
      </div>
    </div>
  );
}
