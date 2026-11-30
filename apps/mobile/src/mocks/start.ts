// Must be first: importing the mock layer evaluates code that needs these.
import './polyfills';
import { server } from '@routly/mocks/native';

/**
 * Demo mode: the app runs on the seeded fleet with no backend.
 *
 * The same handlers and the same invented company as demo.routly.app, from
 * `@routly/mocks` — a reviewer who opens the site and then the phone should be
 * looking at one fleet, not two unrelated sets of trucks. React Native has no
 * service worker, so the layer patches `fetch` rather than installing a worker.
 *
 * The session handler answers with the demo account, so there is no sign-in:
 * the app opens on the map. Anything the handlers do not cover is passed
 * through to the network and will fail like any other request, which is the
 * behaviour that makes a gap obvious instead of silently empty.
 *
 * Both of these are reached through `src/mocks/index.ts`, which is the only
 * thing that decides whether the demo is on.
 */

/** @public Reached through `require('./start')` in `src/mocks/index.ts`. */
export function startMockServer(): void {
  server.listen();
}

/** @public Reached through `require('./start')` in `src/mocks/index.ts`. */
export function stopMockServer(): void {
  server.close();
}
