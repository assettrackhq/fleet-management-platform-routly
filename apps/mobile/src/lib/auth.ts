import { expoClient } from '@better-auth/expo/client';
import { createAuthClient } from 'better-auth/react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { API_URL } from './config';

/**
 * The web build's stand-in for the keychain.
 *
 * `expo-secure-store` has no web implementation — its web module is an empty
 * object — so every read Better Auth made through it threw, and with it every
 * request `src/api/client.ts` sent, which asks for the cookie first. The web
 * build is a development convenience rather than a shipping target, and
 * `localStorage` is what `lib/storage.ts` already uses there.
 */
const webStorage = {
  getItem: (key: string) => localStorage.getItem(key),
  getItemAsync: async (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
  setItemAsync: async (key: string, value: string) => localStorage.setItem(key, value),
};

/**
 * The app signs in against Routly's own backend.
 *
 * The API accepts nothing an Auth0 browser redirect would issue, so the app
 * signs in through Better Auth only.
 *
 * Better Auth's Expo client keeps the session in the device keychain and
 * attaches it to every request it makes, which is why nothing here handles
 * tokens by hand.
 */

export const authClient = createAuthClient({
  baseURL: `${API_URL}/auth`,
  plugins: [
    expoClient({
      scheme: 'routly',
      storagePrefix: 'routly',
      // The keychain, not AsyncStorage: a session token is a credential.
      storage: Platform.OS === 'web' ? webStorage : SecureStore,
    }),
  ],
});

/**
 * The session cookie, for calls to the rest of the API.
 *
 * Better Auth's own methods carry it themselves; `src/api/client.ts` talks to
 * `/v1/*`, which does not go through the auth client, so it asks for this.
 */
export async function getSessionCookie(): Promise<string | null> {
  try {
    const cookie = await authClient.getCookie();
    return cookie && cookie.length > 0 ? cookie : null;
  } catch {
    // The keychain can refuse to answer, and it does not fail quietly: it
    // throws `A required entitlement is not present`, which happens on a build
    // whose signing does not match the one that wrote the item — an app
    // installed over a build signed by a different profile, or run unsigned.
    //
    // `ApiClient` asks for this before every request, so the exception came out
    // ahead of `fetch` and took the request with it. Every screen in the app
    // was empty, the demo included, which has no session to look for in the
    // first place and still could not get past this line. A keychain that
    // cannot be read means there is no session, which is an answer.
    return null;
  }
}
