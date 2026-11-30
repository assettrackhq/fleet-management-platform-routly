import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Where the user's own choices are kept between launches.
 *
 * The cache this replaces was an in-memory `Map` on native, so the theme and
 * the units were forgotten the moment the app was closed — every launch came
 * back in kilometres and the system theme, whatever the user had picked. It
 * also held keys for access tokens, a refresh token and a cached user, all
 * left over from Auth0; the session now lives in the keychain under Better
 * Auth's own keys.
 *
 * Server data is not cached here at all. That is React Query's job.
 */

const isWeb = Platform.OS === 'web';

export const STORAGE_KEYS = {
  USER_PREFERENCES: 'user_preferences',
  /** Set while the viewer has chosen the demo fleet over signing in. */
  DEMO_MODE: 'demo_mode',
} as const;

export const preferencesStorage = {
  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = isWeb ? localStorage.getItem(key) : await SecureStore.getItemAsync(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      // A corrupt or unreadable value is not worth crashing the app over; the
      // defaults are perfectly usable.
      return null;
    }
  },

  async set<T>(key: string, value: T): Promise<void> {
    try {
      const raw = JSON.stringify(value);
      if (isWeb) localStorage.setItem(key, raw);
      else await SecureStore.setItemAsync(key, raw);
    } catch {
      // Losing a preference is not worth interrupting whatever the user was
      // doing when they changed it.
    }
  },

  async remove(key: string): Promise<void> {
    try {
      if (isWeb) localStorage.removeItem(key);
      else await SecureStore.deleteItemAsync(key);
    } catch {
      // Nothing to do — the value is gone either way.
    }
  },
};
