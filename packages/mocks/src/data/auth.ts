import { fixtureUuid } from '../fixtureUuid';
import { faker } from '../seeded';
import { COMPANY, iso } from './primitives';

/** The signed-in demo user and their sessions, in Better Auth’s shape. */

export const DEMO_USER = {
  id: fixtureUuid('usr_demo_admin'),
  name: 'Demo Admin',
  email: 'demo@routly.app',
  emailVerified: true,
  image: '/demo-avatar.svg', // truck placeholder — no real-people photos in the demo
  organizationId: COMPANY.id,
  isActive: true,
  createdAt: iso(faker.date.past({ years: 1 })),
  updatedAt: iso(new Date()),
};

export const DEMO_SESSION = {
  id: fixtureUuid('ses_demo'),
  token: 'demo-session-token',
  userId: DEMO_USER.id,
  expiresAt: iso(faker.date.future({ years: 1 })),
  createdAt: iso(new Date()),
  updatedAt: iso(new Date()),
  ipAddress: '127.0.0.1',
  userAgent:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
};

/**
 * The other places this demo account is signed in.
 *
 * The profile page lists them so a browser left open somewhere can be found and
 * ended; with only the current session there is nothing to demonstrate.
 */
export const DEMO_OTHER_SESSIONS = [
  {
    id: fixtureUuid('ses_demo_phone'),
    token: 'demo-session-phone',
    userId: DEMO_USER.id,
    expiresAt: iso(faker.date.soon({ days: 5 })),
    createdAt: iso(faker.date.recent({ days: 2 })),
    updatedAt: iso(faker.date.recent({ days: 1 })),
    ipAddress: '10.0.0.42',
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  },
  {
    id: fixtureUuid('ses_demo_office'),
    token: 'demo-session-office',
    userId: DEMO_USER.id,
    expiresAt: iso(faker.date.soon({ days: 6 })),
    createdAt: iso(faker.date.recent({ days: 4 })),
    updatedAt: iso(faker.date.recent({ days: 3 })),
    ipAddress: '192.168.1.14',
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0 Safari/537.36 Edg/139.0',
  },
];
