import { createRouter, RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { routeFallbacks } from '@/components/routeFallbacks';
import type { StaticAuthUser } from '@/lib/authMode';
import { demoMocks } from '@/lib/demoMocks';
import { installStaleChunkRecovery } from '@/lib/staleChunkRecovery';
import { AuthInitializer } from '@/providers/AuthInitializer';
import { AuthProvider } from '@/providers/AuthProvider';
import { QueryProvider } from '@/providers/QueryProvider';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { i18nReady } from './i18n';
import { routeTree } from './routeTree.gen';
import './globals.css';

// Must run before the router can attempt its first lazy import.
installStaleChunkRecovery();

/**
 * Every page is its own lazy chunk, so without preloading a click starts the
 * download that the click is waiting for. Measured on the demo: the content area goes empty
 * for the ~40-85ms it took to fetch `index.lazy-*.js` and whatever it pulled in
 * turn, which reads as the whole screen blinking between two pages.
 *
 * `intent` starts that fetch on hover or keyboard focus instead, so by the time
 * the pointer lands the chunk is already in memory and the new page renders in
 * the same frame the old one leaves.
 *
 * `defaultPreloadStaleTime: 0` because React Query owns the data cache here;
 * without it the router would keep its own copy of loader results and the two
 * would disagree about what is fresh.
 */
const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
  ...routeFallbacks,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

/**
 * The mock network, reached by replacing `fetch` rather than by a worker.
 *
 * It is the mobile app's adapter — React Native has no service worker — and it
 * is plain web API with nothing native in it, so it runs here too, against the
 * same handlers. It short-circuits inside `fetch`, before a worker would see
 * the request, so the two never both answer one call.
 */
async function interceptFetch() {
  const { server } = await import('@routly/mocks/native');
  server.listen();
}

/**
 * In demo mode (`VITE_DEMO=true`) serve the seeded fake data with no backend,
 * and hand back the identity the demo is signed in as. The dynamic imports
 * keep MSW and the mock layer out of the normal production bundle (the branch
 * is dropped at build time when VITE_DEMO is undefined).
 *
 * Whether it worked is recorded rather than thrown. A service worker is not
 * something a page may assume it can have: Firefox private windows, locked
 * browsers and embedded webviews all refuse to register one, and so does the
 * preview pane this repository is often looked at through. A rejection must
 * not escape into a bare `.then()`: `createRoot` would never run and the pre-paint
 * shell in `index.html` would stay on screen — a demo that looks like it is still
 * loading, forever, with the only explanation in a console nobody has open.
 *
 * Mounting without mocks is not much of a demo, but every screen already knows
 * how to report a request it could not make, and the root route says what
 * actually happened. Both beat a skeleton that never resolves.
 *
 * THE INTERCEPTOR GOES FIRST
 *
 * The in-page fetch interceptor answers inside `fetch`, before a service
 * worker would ever see the request — the worker is then a second net, not
 * the only one. That order matters twice. The first queries (the session
 * among them) would otherwise race the worker's registration, and a page the worker
 * does not control yet sends them to a backend the demo does not have — the demo
 * would open on the sign-in form until somebody reloaded. And a
 * click-storm does not depend on worker messaging, which stalls exactly when
 * the main thread is busiest: every request that walks past the mocks meets a
 * host serving the SPA shell with a 200, and the screens drown in
 * "[queryKey] data is undefined".
 */
async function enableMocking(): Promise<StaticAuthUser | undefined> {
  if (import.meta.env.VITE_DEMO !== 'true') return;
  const [{ worker }, { DEMO_USER }, { seedDemoLocalState }] = await Promise.all([
    import('@routly/mocks/browser'),
    import('@routly/mocks'),
    // The KPI board lives in localStorage rather than behind the API, so no
    // handler can fill it; without this the demo's KPI page is empty.
    import('@routly/mocks/local-state'),
  ]);
  seedDemoLocalState();

  let intercepted = false;
  try {
    await interceptFetch();
    intercepted = true;
  } catch (error) {
    console.error('[demo] the fetch interceptor did not start', error);
  }

  const started = await worker
    .start({
      onUnhandledFrame: 'bypass',
      serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
      quiet: true,
    })
    .then(() => true)
    .catch((error: unknown) => {
      console.warn('[demo] no service worker', error);
      return false;
    });

  if (!intercepted && (!started || !navigator.serviceWorker?.controller)) {
    try {
      await interceptFetch();
      intercepted = true;
    } catch (error) {
      console.error('[demo] the mock layer did not start', error);
    }
  }

  // Covered means at least one layer answers: the interceptor, or a worker
  // that actually controls this page. Anything else is the flag the root
  // route reports on screen.
  const covered = intercepted || (started && !!navigator.serviceWorker?.controller);
  if (!covered) demoMocks.hasFailed = true;

  return {
    id: DEMO_USER.id,
    name: DEMO_USER.name,
    email: DEMO_USER.email,
    image: DEMO_USER.image,
  };
}

// The first render waits for the language in use, so no component flashes an
// untranslated key on mount.
Promise.all([enableMocking(), i18nReady]).then(([demoUser]) => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ThemeProvider>
        <ErrorBoundary>
          <QueryProvider>
            <AuthProvider demoUser={demoUser}>
              <AuthInitializer>
                <RouterProvider router={router} />
              </AuthInitializer>
            </AuthProvider>
          </QueryProvider>
        </ErrorBoundary>
      </ThemeProvider>
    </StrictMode>
  );
});
