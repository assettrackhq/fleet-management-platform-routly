import { preferencesStorage, STORAGE_KEYS } from '@/lib/storage';

/**
 * The demo fleet, and who is allowed to ask for it.
 *
 * It is not a build-time fact only: if `EXPO_PUBLIC_DEMO=true` alone produced a
 * separate binary that skipped sign-in, and every other build had no way to
 * reach it, the demo would be useful to exactly one audience — whoever we
 * handed that binary to — and the App Store reviewer would need a real
 * account, on a backend where sign-up is disabled.
 *
 * So the demo is a choice made on the sign-in screen. The build flag
 * still works and still means "start in the demo", which is what the TestFlight
 * demo build wants; the difference is that a normal build can now enter it too.
 *
 * The cost is that the handlers and the seeded fleet ship in every bundle
 * rather than being minified out of the production one. The mock layer is a
 * `fetch` patch of our own rather than MSW's runtime, so what that adds is the
 * fixtures and the handlers, not an interception library.
 */

/** Whether this build starts in the demo. Inlined by Expo at build time. */
const IS_DEMO_BUILD = process.env.EXPO_PUBLIC_DEMO === 'true';

/**
 * The same fact as a string, so a built binary can be asked without running it.
 *
 * Hermes keeps string literals in the bytecode's string table, so
 * `strings main.jsbundle` finds this in an archive that has already been signed
 * — which is the check `scripts/check-demo-bundle.sh` runs before an upload.
 * Everything else in the demo is identical between the two builds: the handlers
 * and the seeded fleet ship either way, and the only difference is one branch
 * that dead-code elimination removes.
 *
 * @public Read from the built bundle by `scripts/check-demo-bundle.sh`, not imported.
 */
export const BUILD_FLAVOUR = IS_DEMO_BUILD ? 'routly-build-demo' : 'routly-build-live';

let isActive = false;

function mockServer() {
  return require('./start') as typeof import('./start');
}

function enter(): void {
  if (isActive) return;
  mockServer().startMockServer();
  isActive = true;
}

function leave(): void {
  if (!isActive) return;
  mockServer().stopMockServer();
  isActive = false;
}

/**
 * Starts the mock layer when this is a demo build, and does nothing otherwise.
 *
 * Called from the root layout before anything can make a request — a demo build
 * must not reach the network even once, and reading the stored choice is async.
 */
export function startDemoMocks(): void {
  if (IS_DEMO_BUILD) enter();
}

/**
 * The demo the app was left in, if any.
 *
 * Someone who taps the demo button, closes the app and opens it again should
 * still be in the demo rather than back at a sign-in form they already declined.
 */
export async function restoreDemo(): Promise<boolean> {
  if (IS_DEMO_BUILD) {
    enter();
    return true;
  }
  if (await preferencesStorage.get<boolean>(STORAGE_KEYS.DEMO_MODE)) enter();
  return isActive;
}

export async function enableDemo(): Promise<void> {
  enter();
  await preferencesStorage.set(STORAGE_KEYS.DEMO_MODE, true);
}

export async function disableDemo(): Promise<void> {
  leave();
  await preferencesStorage.remove(STORAGE_KEYS.DEMO_MODE);
}

/**
 * Who the demo is signed in as.
 *
 * The mock layer answers the session endpoint, but Better Auth's Expo client
 * never asks: with nothing in the keychain it reports "no session" without
 * making the request, so the demo stopped at the sign-in form. A demo has no
 * session to validate — this is the account it is looking at, taken from the
 * same fixtures the handlers serve so the name on the settings screen matches
 * the one the API returns.
 */
export function demoUser(): { id: string; email: string; name: string } | null {
  if (!isActive) return null;
  const { DEMO_USER } = require('@routly/mocks') as {
    DEMO_USER: { id: string; email: string; name: string };
  };
  return { id: DEMO_USER.id, email: DEMO_USER.email, name: DEMO_USER.name };
}
