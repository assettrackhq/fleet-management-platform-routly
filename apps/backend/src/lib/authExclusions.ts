/**
 * Which URLs run without a session.
 *
 * Its own module rather than a helper inside `auth.ts`, because that file
 * imports the Better Auth instance and so needs a database the moment it is
 * loaded — this rule can then be tested on its own.
 */

/**
 * /auth is the Better Auth handler mount — it must run unauthenticated. The
 * two OAuth discovery documents are how an agent learns where to sign in, so
 * they are read before there is anything to sign in with.
 */
export const DEFAULT_EXCLUDED_PATHS = [
  '/health',
  '/webhook',
  '/docs',
  '/auth',
  '/.well-known/oauth-protected-resource',
  '/.well-known/oauth-authorization-server',
];

/**
 * Whether a URL is one of the paths that runs without a session.
 *
 * By prefix, which is what makes `/auth` cover the whole Better Auth mount and
 * `/webhook` cover every provider — and what makes adding a path here a
 * decision about a subtree rather than about one route. A query string is
 * matched separately, because `/health?probe=1` is the same path.
 */
export function isExcludedPath(url: string, excluded: string[]): boolean {
  return excluded.some(
    (path) => url === path || url.startsWith(`${path}/`) || url.startsWith(`${path}?`)
  );
}
