// @vitest-environment jsdom
import { createRoutlyAuthClient } from '@routly/auth';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Regression: the auth client was built from baseURL="<origin>/api" plus
 * basePath="/auth". better-auth treats a path-carrying baseURL as the base and
 * skips basePath, so sign-in posted to /api/sign-in/email. The backend mounts
 * the handler at /auth/* and its session guard only excludes /auth, so the
 * guard rejected every sign-in with 401 and login could never succeed.
 *
 * Asserted on the URL the real client requests, not on a copy of the rule.
 */
async function signInUrl(apiUrl: string | undefined): Promise<string> {
  const fetchSpy = vi.fn(async () => Response.json({}));
  vi.stubGlobal('fetch', fetchSpy);
  await createRoutlyAuthClient(apiUrl).signIn.email({ email: 'a@b.co', password: 'x' });
  const [input] = fetchSpy.mock.calls[0] as unknown as [RequestInfo | URL];
  return input instanceof Request ? input.url : String(input);
}

describe('auth client base URL', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('signs in under /api/auth for a same-origin deployment', async () => {
    expect(await signInUrl(undefined)).toBe(`${window.location.origin}/api/auth/sign-in/email`);
  });

  it('signs in under /auth of an absolute API URL, without doubling a slash', async () => {
    expect(await signInUrl('https://api.example.com/')).toBe(
      'https://api.example.com/auth/sign-in/email'
    );
  });
});
