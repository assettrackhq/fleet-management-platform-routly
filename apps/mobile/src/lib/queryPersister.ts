import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/**
 * The last answers the server gave, kept on disk.
 *
 * A phone in a lorry loses signal, and React Query's cache lives in memory and
 * goes with the process, so without this the app opens to empty screens. What
 * someone wants in a dead spot is not nothing — it is the fleet
 * as it was twenty minutes ago, clearly labelled as such.
 *
 * Written through `expo-file-system` rather than AsyncStorage: the file API is
 * already a dependency, and this avoids adding a native module for something
 * that is one JSON document. It is not the keychain — this is server data that
 * the session already gates, not a credential — and it is in the document
 * directory rather than the cache so the system does not reclaim it in exactly
 * the low-storage moment the network is also gone.
 *
 * Writes are fire-and-forget and failures are swallowed. Persistence is a
 * convenience; an app that crashes because it could not write a cache file has
 * traded a small benefit for a large fault.
 *
 * On web the file is `localStorage` under the same key — the native file API
 * has nothing to write to there — which is the same split `lib/storage.ts`
 * already uses for preferences.
 */

const FILE_NAME = 'query-cache.json';
const STORAGE_KEY = 'routly.query-cache';

const isWeb = Platform.OS === 'web';

/** The client as text, and back. Pure so the failure modes stay testable. */
export function encodeClient(client: PersistedClient): string {
  return JSON.stringify(client);
}

export function decodeClient(raw: string | null | undefined): PersistedClient | undefined {
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as PersistedClient;
  } catch {
    // A half-written or outdated file is not worth reasoning about; start
    // from nothing and let the network fill it in.
    return undefined;
  }
}

function cacheFile(): File {
  return new File(Paths.document, FILE_NAME);
}

const webPersister: Persister = {
  async persistClient(client: PersistedClient) {
    try {
      localStorage.setItem(STORAGE_KEY, encodeClient(client));
    } catch {
      // A cache that could not be written is a cache that will be rebuilt.
    }
  },

  async restoreClient() {
    try {
      return decodeClient(localStorage.getItem(STORAGE_KEY));
    } catch {
      return undefined;
    }
  },

  async removeClient() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing to do about it, and nothing depends on it.
    }
  },
};

const nativePersister: Persister = {
  async persistClient(client: PersistedClient) {
    try {
      const file = cacheFile();
      if (file.exists) file.delete();
      file.create();
      file.write(encodeClient(client));
    } catch {
      // A cache that could not be written is a cache that will be rebuilt.
    }
  },

  async restoreClient() {
    try {
      const file = cacheFile();
      if (!file.exists) return undefined;
      return decodeClient(file.textSync());
    } catch {
      return undefined;
    }
  },

  async removeClient() {
    try {
      const file = cacheFile();
      if (file.exists) file.delete();
    } catch {
      // Nothing to do about it, and nothing depends on it.
    }
  },
};

export const filePersister: Persister = isWeb ? webPersister : nativePersister;
