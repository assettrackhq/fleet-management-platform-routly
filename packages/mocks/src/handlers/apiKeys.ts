import type { ApiScope } from '@routly/shared';
import { HttpResponse, http } from 'msw';
import { DEMO_USER } from '../data';
import { fixtureUuid } from '../fixtureUuid';
import { json } from './support';

/**
 * API keys, in the demo.
 *
 * The list is in memory so the demo behaves like the product: issue a key and
 * it appears, revoke it and the row goes grey. The token handed back is
 * obviously fake and obviously formatted like a real one, which is the point —
 * a visitor should see what they would paste into their own script.
 */

interface DemoKey {
  id: string;
  name: string;
  prefix: string;
  role: 'USER' | 'MANAGER' | 'ADMIN';
  scopes: ApiScope[];
  createdById: string;
  createdByEmail: string;
  createdByName: string | null;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

const ago = (days: number) => new Date(Date.now() - days * 86400000).toISOString();

const keys: DemoKey[] = [
  {
    id: fixtureUuid('key_demo_export'),
    name: 'Nightly export to the ERP',
    prefix: 'rk_7Kd2pQ1x',
    role: 'USER',
    scopes: ['read'],
    createdById: DEMO_USER.id,
    createdByEmail: DEMO_USER.email,
    createdByName: DEMO_USER.name,
    lastUsedAt: ago(0.2),
    expiresAt: null,
    revokedAt: null,
    createdAt: ago(64),
  },
  {
    id: fixtureUuid('key_demo_dispatch'),
    name: 'Dispatch board (read only)',
    prefix: 'rk_Lm9vTz4b',
    role: 'USER',
    scopes: ['read'],
    createdById: DEMO_USER.id,
    createdByEmail: DEMO_USER.email,
    createdByName: DEMO_USER.name,
    lastUsedAt: ago(11),
    expiresAt: new Date(Date.now() + 40 * 86400000).toISOString(),
    revokedAt: null,
    createdAt: ago(120),
  },
  {
    id: fixtureUuid('key_demo_retired'),
    name: 'Old telematics bridge',
    prefix: 'rk_Qs3hWn8c',
    role: 'MANAGER',
    scopes: ['read', 'write', 'commands'],
    createdById: DEMO_USER.id,
    createdByEmail: DEMO_USER.email,
    createdByName: DEMO_USER.name,
    lastUsedAt: ago(190),
    expiresAt: null,
    revokedAt: ago(30),
    createdAt: ago(400),
  },
];

/** Looks like the real thing — `rk_` plus 43 base64url characters. */
function fakeToken(): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let body = '';
  for (let i = 0; i < 43; i += 1) {
    body += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `rk_${body}`;
}

export const apiKeyHandlers = [
  http.get('*/v1/admin/api-keys', () => json({ data: keys })),

  http.post('*/v1/admin/api-keys', async ({ request }) => {
    const body = (await request.json()) as {
      name: string;
      role?: DemoKey['role'];
      scopes?: ApiScope[];
      expiresAt?: string;
    };
    const token = fakeToken();
    const created: DemoKey = {
      id: fixtureUuid(`key_${Date.now()}`),
      name: body.name,
      prefix: token.slice(0, 11),
      role: body.role ?? 'USER',
      scopes: body.scopes?.length ? [...new Set(body.scopes)] : ['read'],
      createdById: DEMO_USER.id,
      createdByEmail: DEMO_USER.email,
      createdByName: DEMO_USER.name,
      lastUsedAt: null,
      expiresAt: body.expiresAt ?? null,
      revokedAt: null,
      createdAt: new Date().toISOString(),
    };
    keys.unshift(created);
    return json({ ...created, token }, { status: 201 });
  }),

  http.delete('*/v1/admin/api-keys/:id', ({ params }) => {
    const key = keys.find((row) => row.id === params.id);
    if (!key) return new HttpResponse(null, { status: 404 });
    key.revokedAt = new Date().toISOString();
    return new HttpResponse(null, { status: 204 });
  }),
];
