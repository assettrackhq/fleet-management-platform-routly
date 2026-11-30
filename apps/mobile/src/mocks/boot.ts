import { startDemoMocks } from './index';

/**
 * Starts the demo before anything else in the app is imported.
 *
 * `startDemoMocks` must not be called from the root layout's body, which runs
 * after every one of that file's imports has been evaluated — including the
 * providers, and through them the Better Auth client, which is constructed at
 * module scope. On the web that ordering does not matter: the demo there is a
 * service worker and it intercepts whatever reference a caller holds. On a
 * phone there is no service worker and the demo is a patch of `globalThis.fetch`,
 * so it only reaches callers that look the global up when they send. Anything
 * that captured `fetch` while it was being constructed would go to the
 * network instead.
 *
 * Importing this first closes that window. It is a side-effect module rather
 * than a call so that it cannot be reordered by a formatter or by an import
 * sorter, both of which move statements and neither of which moves imports past
 * each other.
 */

startDemoMocks();
