/**
 * Whether the demo's mock service worker refused to start.
 *
 * `main.tsx` finds this out before React mounts; the root route is what can
 * say so on screen, and only once the toaster below it exists. The two need
 * somewhere to meet, and threading a prop through four providers for a case
 * that almost never happens is worse than a module holding one boolean.
 */
export const demoMocks = { hasFailed: false };
