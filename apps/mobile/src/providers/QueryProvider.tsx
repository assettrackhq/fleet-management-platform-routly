import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import * as Network from 'expo-network';
import { type ReactNode, useEffect } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { filePersister } from '@/lib/queryPersister';

/**
 * Server data, and when it is worth asking for.
 *
 * React Query has no idea what a React Native app is doing on its own: with
 * nothing wired to `AppState` it considers the app permanently focused, so
 * every `refetchInterval` in this app — vehicles and notifications every 30
 * seconds, events every minute — kept firing while the phone was in a pocket.
 * Left overnight that is around 3,000 requests, each one a query against
 * Postgres and ClickHouse, for a screen nobody is looking at.
 *
 * `onlineManager` was equally unwired, so `refetchOnReconnect` never fired:
 * coming back into coverage left the app showing whatever it had.
 *
 * The cache is written to disk as well as held in memory, so a phone that
 * opens the app in a dead spot sees the fleet as it was rather than a set of
 * empty screens. A day is the ceiling: older than that and the positions are
 * not worth showing even with a label on them.
 */

/** Older than this and last-known is not worth showing. */
const MAX_CACHE_AGE = 24 * 60 * 60 * 1000;

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A 401 or a 404 will not become a 200 by being asked again; retrying
      // those spends the user's battery and the server's time on a settled
      // answer. Anything else gets two more attempts.
      retry: (failureCount, error) => {
        const status = (error as { status?: number })?.status;
        if (status && status >= 400 && status < 500) return false;
        return failureCount < 2;
      },
      staleTime: 30 * 1000,
      // Longer than the memory cache would need, because this is also how long
      // an entry survives on disk: React Query will not restore something it
      // would immediately garbage-collect.
      gcTime: MAX_CACHE_AGE,
      refetchOnMount: true,
      // Foreground, for a phone. Wired to AppState below.
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
    },
    mutations: {
      // Signing in is a mutation, and a refused password would be sent three
      // times: React Query retries any error, including the ones that mean
      // "no".
      retry: false,
    },
  },
});

/** Polling only runs while the app is on screen. */
function onAppStateChange(status: AppStateStatus) {
  focusManager.setFocused(status === 'active');
}

/** Connectivity, for `refetchOnReconnect`. */
function watchConnection(setOnline: (online: boolean) => void) {
  const subscription = Network.addNetworkStateListener((state) => {
    setOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
  });
  return () => subscription.remove();
}

interface QueryProviderProps {
  children: ReactNode;
}

export function QueryProvider({ children }: QueryProviderProps) {
  // Both listeners are wired here rather than beside the client above, because
  // `app.json` asks for static rendering on web and that renders every route in
  // Node first. `expo-network` reaches for `window` the moment it is given a
  // listener, so registering at module scope failed the whole web export with
  // "window is not defined" before a single route was written. An effect never
  // runs during that pass, and the provider wraps the app, so it mounts once
  // and lives as long as the module would have.
  useEffect(() => {
    onlineManager.setEventListener(watchConnection);
    const subscription = AppState.addEventListener('change', onAppStateChange);
    return () => subscription.remove();
  }, []);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: filePersister,
        maxAge: MAX_CACHE_AGE,
        // Bump when a cached response shape changes, so an old file is
        // discarded rather than fed to code that cannot read it.
        buster: 'v1',
        dehydrateOptions: {
          // Only settled queries are worth keeping. A query that was still in
          // flight when the app closed has nothing to restore.
          shouldDehydrateQuery: (query) => query.state.status === 'success',
        },
      }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}

// Export query client for manual invalidation
export { queryClient };
