import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../native';

/**
 * The one seam that only ships to phones.
 *
 * The browser demo is a service worker and the Node demo is MSW's own server;
 * both are somebody else's code and both are exercised every time the web app
 * or a test runs. The React Native demo is a patch of `globalThis.fetch`
 * written here, and until this file nothing ran it.
 *
 * A native build can ship with the fleet bundled, the demo switched on and
 * every screen empty. Two causes, both on this path and both invisible to the
 * web demo: a keychain read that throws before `fetch` is ever called, handled
 * in the app's `getSessionCookie`, and `Headers.getSetCookie`,
 * which MSW calls on every response it builds and which React Native does not
 * have. The second one is pinned below.
 */

const ORIGIN = 'http://localhost:3001/api';

let passthrough: ReturnType<typeof vi.fn>;

beforeEach(() => {
  // The app that failed was a release build, and MSW is a library that behaves
  // differently when it thinks it is one.
  vi.stubEnv('NODE_ENV', 'production');

  // Stands in for the network. Anything that reaches it is a request the demo
  // failed to answer, which on a phone is an empty screen.
  passthrough = vi.fn(async () => new Response('{}', { status: 502 }));
  globalThis.fetch = passthrough as unknown as typeof fetch;

  server.listen();
});

afterEach(() => {
  server.close();
  vi.unstubAllEnvs();
});

describe('the React Native demo', () => {
  it('answers the fleet without touching the network', async () => {
    const response = await fetch(`${ORIGIN}/v1/vehicles?limit=50`);

    expect(passthrough).not.toHaveBeenCalled();
    expect(response.status).toBe(200);

    const body = (await response.json()) as { data: unknown[] };
    expect(body.data.length).toBeGreaterThan(0);
  });

  it('answers a request built as a Request object', async () => {
    // `src/api/client.ts` passes a string, Better Auth passes its own Request.
    const response = await fetch(new Request(`${ORIGIN}/v1/vehicles/summary`));

    expect(passthrough).not.toHaveBeenCalled();
    expect(response.status).toBe(200);
  });

  it('answers the session, so the demo has somebody signed in', async () => {
    const response = await fetch(`${ORIGIN}/auth/get-session`);
    const body = (await response.json()) as { user?: { email?: string } };

    expect(passthrough).not.toHaveBeenCalled();
    expect(body.user?.email).toBeTruthy();
  });

  it('passes anything it has no answer for to the network', async () => {
    await fetch('https://example.invalid/whatever');

    expect(passthrough).toHaveBeenCalledTimes(1);
  });

  it('answers on a runtime whose Headers has no getSetCookie', async () => {
    // React Native's `Headers` is `whatwg-fetch`'s and predates the method MSW
    // calls on every response it builds, so `HttpResponse.json` threw
    // `undefined is not a function` inside every handler. Node has the method
    // and so does the browser, which is why only the phone was empty.
    const descriptor = Object.getOwnPropertyDescriptor(Headers.prototype, 'getSetCookie');
    Reflect.deleteProperty(Headers.prototype, 'getSetCookie');

    try {
      server.close();
      server.listen();
      const response = await fetch(`${ORIGIN}/v1/vehicles?limit=5`);

      expect(passthrough).not.toHaveBeenCalled();
      const body = (await response.json()) as { data: unknown[] };
      expect(body.data.length).toBeGreaterThan(0);
    } finally {
      Reflect.deleteProperty(Headers.prototype, 'getSetCookie');
      if (descriptor) Object.defineProperty(Headers.prototype, 'getSetCookie', descriptor);
    }
  });

  it('takes over a fetch that cannot be assigned to', async () => {
    // Hardening, not a reproduction. React Native installs `fetch` as a lazy
    // accessor and `expo-router/entry` redefines it with a descriptor naming
    // only `value`; replayed, that leaves it writable. This pins the behaviour
    // for the day it does not, because an assignment that loses to a read-only
    // property fails silently in sloppy mode.
    server.close();
    Object.defineProperty(globalThis, 'fetch', { value: passthrough, writable: false });

    server.listen();
    const response = await fetch(`${ORIGIN}/v1/vehicles?limit=5`);

    expect(passthrough).not.toHaveBeenCalled();
    expect(response.status).toBe(200);
  });

  it('puts the original fetch back', () => {
    server.close();
    expect(globalThis.fetch).toBe(passthrough);
  });
});
