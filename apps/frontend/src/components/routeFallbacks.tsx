import type { ErrorComponentProps } from '@tanstack/react-router';
import { ErrorFallback } from './ErrorFallback';
import { NotFoundState } from './NotFoundState';

/**
 * What the router shows when a route has nothing of its own to show.
 *
 * Without these it falls back to a bare "Not Found" paragraph and an English
 * "Something went wrong!", both unstyled, and the second one catches a route's
 * render error before the app's translated `ErrorBoundary` ever sees it.
 *
 * The not-found default renders in the root route, outside the app shell, so
 * it centres itself on the screen. Unknown addresses under `/dashboard` never
 * reach it: the splat route there draws the same message inside the shell.
 */
export const routeFallbacks = {
  defaultNotFoundComponent: () => <NotFoundState className="min-h-screen" />,
  defaultErrorComponent: ({ error }: ErrorComponentProps) => (
    <ErrorFallback error={error} className="min-h-[60vh]" />
  ),
};
