import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { type ReactNode, useState } from 'react';
import { toast } from 'sonner';
import i18n from '@/i18n';
import { STALE_SHORT_MS } from '@/lib/constants';

interface QueryProviderProps {
  children: ReactNode;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return i18n.t('common.unexpectedError');
}

export function QueryProvider({ children }: QueryProviderProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        mutationCache: new MutationCache({
          onError: (error, _variables, _context, mutation) => {
            // Skip if mutation has its own onError handler
            if (mutation.options.onError) return;

            const message = getErrorMessage(error);
            toast.error(i18n.t('common.operationFailed'), {
              description: message,
            });
          },
        }),
        defaultOptions: {
          queries: {
            // Default settings for all queries
            staleTime: STALE_SHORT_MS, // 30 seconds
            gcTime: 5 * 60 * 1000, // 5 minutes (formerly cacheTime)
            // A 401, a 403 or a 404 will not change its mind on the second
            // ask. Retrying them tripled the requests behind an expired
            // session and delayed the redirect to the login screen by the
            // length of two backoffs.
            retry: (failureCount, error) => {
              // `RoutlyApiError.status`; the axios-shaped `response.status` is gone.
              const status = (error as { status?: unknown })?.status;
              if (typeof status !== 'number') return failureCount < 2;
              if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
                return false;
              }
              return failureCount < 2;
            },
            retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
            refetchOnWindowFocus: true,
            refetchOnReconnect: true,
          },
          mutations: {
            // A rejected write is a decision, not a hiccup: sending it again
            // risks acting twice on anything the server did accept.
            retry: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {import.meta.env.DEV && (
        <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-left" />
      )}
    </QueryClientProvider>
  );
}
