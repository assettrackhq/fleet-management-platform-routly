/**
 * The demo fleet, and the request handlers that serve it.
 *
 * This is the dataset behind demo.routly.app and behind the mobile app's demo
 * build. It lives in its own package rather than inside the web app because
 * the two demos should be showing the same fleet: a reviewer who opens the
 * site and then the phone is looking at one company, not two unrelated sets of
 * invented trucks. The same handlers also back the web app's tests, so a fixture
 * that drifts from the API shape fails a test rather than quietly misleading a
 * demo.
 *
 * Environment-specific entry points are separate so a bundler only pulls what
 * the platform has: `@routly/mocks/browser` (service worker), `/node` (tests),
 * `/native` (React Native), `/local-state` (browser storage seeding).
 */

// `activity` and `live` are the fixtures behind the screens the wildcards used
// to answer with nothing. Public so the web app can type-check them against its
// own API contracts; see `apps/frontend/src/lib/api/demoContract.ts`.
export * from './activity';
export * from './data';
export { handlers } from './handlers';
export * from './live';
export { tripDetail } from './tripDetail';

// The vehicle page's «Data» tab, public for the same reason.
export * from './vehicleData';
