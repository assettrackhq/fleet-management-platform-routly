import { createRoutlyClient } from '@routly/sdk';
import { authClient, getSessionCookie } from '@/lib/auth';
import { API_URL } from '@/lib/config';

export const sdk = createRoutlyClient({
  baseUrl: API_URL,
  timeoutMs: false, // Preserve mobile requests without a fixed deadline.
  headers: { Accept: 'application/json' },
  beforeRequest: async (_url, headers) => {
    // Better Auth stores a cookie, not a bearer token, in the keychain.
    const cookie = await getSessionCookie();
    if (cookie) headers.set('Cookie', cookie);
  },
  onUnauthorized: async () => {
    await authClient.$store.atoms.session.get().refetch({ query: { disableCookieCache: true } });
  },
});
