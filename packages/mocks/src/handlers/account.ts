import { http } from 'msw';
import { DEMO_OTHER_SESSIONS, DEMO_SESSION, DEMO_USER } from '../data';
import { userPreferences, userProfile } from '../operations';
import { json } from './support';

/** Auth, health, and the endpoints the profile page is built on. */

/** Revoking in the demo has to actually remove the row, or nothing appears to happen. */
let demoOtherSessions = [...DEMO_OTHER_SESSIONS];

export const accountHandlers = [
  // --- Auth & health -------------------------------------------------------
  http.get('*/get-session', () => json({ session: DEMO_SESSION, user: DEMO_USER })),
  http.get('*/auth/session', () => json({ session: DEMO_SESSION, user: DEMO_USER })),
  http.post('*/sign-in/email', () =>
    json({ token: DEMO_SESSION.token, user: DEMO_USER, redirect: false })
  ),
  http.post('*/sign-out', () => json({ success: true })),

  // The account endpoints the profile page is built on. Without them the demo
  // shows its error states instead of the feature.
  http.post('*/update-user', () => json({ status: true })),
  http.post('*/change-password', () => json({ status: true })),
  http.get('*/list-sessions', () => json([DEMO_SESSION, ...demoOtherSessions])),
  http.post('*/revoke-session', async ({ request }) => {
    const { token } = (await request.json()) as { token: string };
    demoOtherSessions = demoOtherSessions.filter((session) => session.token !== token);
    return json({ status: true });
  }),
  http.post('*/revoke-sessions', () => {
    demoOtherSessions = [];
    return json({ status: true });
  }),
  // The demo has no identity provider behind it, and the sign-in page asks
  // before it draws the button.
  http.get('*/v1/auth/providers', () => json({ password: true, sso: { enabled: false } })),
  http.get('*/health', () => json({ status: 'ok', version: 'demo' })),

  // --- Current user --------------------------------------------------------
  http.get('*/v1/users/me/preferences', () => json(userPreferences)),
  // The demo is the product with fake data, so a preference the UI can change
  // has to stick: without this the map style switcher answered 404 and the map
  // silently ignored the choice.
  http.patch('*/v1/users/me/preferences', async ({ request }) => {
    const patch = (await request.json()) as Record<string, unknown>;
    Object.assign(userPreferences, patch);
    return json(userPreferences);
  }),
  http.get('*/v1/users/me', () => json(userProfile)),
];
