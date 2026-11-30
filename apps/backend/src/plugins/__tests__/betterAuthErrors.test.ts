import { APIError } from 'better-auth/api';
import Fastify from 'fastify';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * What the browser is told when Better Auth refuses a request.
 *
 * Production logged `GET /auth/get-session -> 500` with a rate-limit error
 * inside: Better Auth signals a client-side condition by *throwing* an
 * APIError rather than returning a Response, and the mount caught everything
 * and answered 500. The app reads a 500 on get-session as a broken server —
 * and the user as a lost session — for what is really "slow down".
 */

const handler = vi.fn();
vi.mock('../../lib/auth.js', () => ({ auth: { handler: (req: Request) => handler(req) } }));

async function appWithAuthMount() {
  const { default: betterAuthPlugin } = await import('../betterAuth.js');
  const app = Fastify();
  await app.register(betterAuthPlugin);
  return app;
}

beforeEach(() => {
  handler.mockReset();
});

describe('Better Auth mount', () => {
  it('passes a rate limit through as 429 rather than 500', async () => {
    handler.mockRejectedValue(new APIError('TOO_MANY_REQUESTS', { message: 'Too many requests' }));

    const app = await appWithAuthMount();
    const res = await app.inject({ method: 'GET', url: '/auth/get-session' });

    expect(res.statusCode).toBe(429);
    expect(res.json()).toMatchObject({ message: 'Too many requests' });
  });

  it('passes other client errors through with their own status', async () => {
    handler.mockRejectedValue(new APIError('UNAUTHORIZED', { message: 'Invalid session' }));

    const app = await appWithAuthMount();
    const res = await app.inject({ method: 'GET', url: '/auth/get-session' });

    expect(res.statusCode).toBe(401);
  });

  it('still answers 500 when the failure really is ours', async () => {
    handler.mockRejectedValue(new Error('database is on fire'));

    const app = await appWithAuthMount();
    const res = await app.inject({ method: 'GET', url: '/auth/get-session' });

    expect(res.statusCode).toBe(500);
    // The message never reaches the client.
    expect(res.body).not.toContain('on fire');
  });

  it('forwards a successful response untouched', async () => {
    handler.mockResolvedValue(
      new Response(JSON.stringify({ user: { id: 'u1' } }), { status: 200 })
    );

    const app = await appWithAuthMount();
    const res = await app.inject({ method: 'GET', url: '/auth/get-session' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ user: { id: 'u1' } });
  });

  it.each([
    ['POST', '/auth/oauth2/create-client'],
    ['POST', '/auth/oauth2/update-client'],
    ['POST', '/auth/oauth2/delete-client'],
    ['POST', '/auth/oauth2/client/rotate-secret'],
    ['GET', '/auth/oauth2/get-client?client_id=x'],
    ['GET', '/auth/oauth2/get-clients'],
    ['POST', '/auth/oauth2/%63reate-client'],
    ['POST', '/auth//oauth2/create-client'],
    ['POST', '/auth/oauth2/Create-Client'],
  ] as const)('answers %s %s with 404, without reaching Better Auth', async (method, url) => {
    const app = await appWithAuthMount();
    const res = await app.inject({ method, url, payload: method === 'POST' ? {} : undefined });

    expect(res.statusCode).toBe(404);
    expect(handler).not.toHaveBeenCalled();
  });

  it('still passes the rest of the OAuth server through', async () => {
    handler.mockResolvedValue(new Response('{}', { status: 200 }));

    const app = await appWithAuthMount();
    await app.inject({ method: 'GET', url: '/auth/oauth2/public-client?client_id=x' });

    expect(handler).toHaveBeenCalledOnce();
  });
});
