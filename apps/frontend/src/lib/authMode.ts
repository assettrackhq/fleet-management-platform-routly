/**
 * The local/e2e escape hatch, in one place.
 *
 * It was read only by the API client, which sent `x-test-*` headers while the
 * auth provider went on asking Better Auth for a session it was never going to
 * get — so `VITE_DISABLE_AUTH=1` produced a sign-in screen with mocked API
 * calls behind it, and the e2e suite could not get past the login form.
 *
 * Gated on `import.meta.env.DEV`, so a production bundle cannot carry it no
 * matter what the environment says. The backend needs `SKIP_AUTH=true` to
 * accept the headers, and enforces the same gate on its side.
 */
export const isMockAuth =
  import.meta.env.DEV &&
  (import.meta.env.VITE_DISABLE_AUTH === '1' || import.meta.env.VITE_DISABLE_AUTH === 'true');

/** The identity the backend is told to assume. Matches the seeded demo org. */
export const MOCK_AUTH_USER = {
  id: 'e2e-user',
  name: 'E2E User',
  email: 'e2e@routly.local',
  organizationId: 'demo-fleet',
  role: 'ADMIN',
} as const;

/**
 * An identity the app is given rather than one it fetches.
 *
 * Two things hand one over: `VITE_DISABLE_AUTH` in local and e2e runs, and the
 * public demo, which has no auth server to ask. Both want the same thing — the
 * app signed in on its first render, with no round trip to wait on — so both
 * go through one provider and this is the shape it takes.
 */
export interface StaticAuthUser {
  id: string;
  name: string;
  email: string;
  image?: string;
}

/**
 * Whether there is a session to end. An identity that was handed over (above,
 * or the demo's seeded admin) has none, and `logout` does nothing for it — so
 * the interface offers no "Sign out" rather than one that silently ignores you.
 */
export const canSignOut = !isMockAuth && import.meta.env.VITE_DEMO !== 'true';
