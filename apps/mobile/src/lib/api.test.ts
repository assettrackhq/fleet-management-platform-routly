import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Fetching somebody else's documents.
 *
 * `fetchExternalJson` is what the basemap style downloads through — the API
 * client would prefix the backend's URL and attach the session, neither of
 * which belongs on a tile server. Anything that is not a readable document
 * answers `null`, and the callers draw their fallbacks from there.
 */

vi.mock('expo-secure-store', () => ({
  getItemAsync: async () => null,
  setItemAsync: async () => {},
  deleteItemAsync: async () => {},
}));
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('better-auth/react', () => ({ createAuthClient: () => ({}) }));
vi.mock('@better-auth/expo/client', () => ({ expoClient: () => ({}) }));

const { fetchExternalJson } = await import('./api');

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchExternalJson', () => {
  it('parses a readable document', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ a: 1 }) }));
    expect(await fetchExternalJson('https://tiles.example/style.json')).toEqual({ a: 1 });
  });

  it('answers null for an unreadable one', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404 }));
    expect(await fetchExternalJson('https://tiles.example/missing')).toBeNull();
  });

  it('answers null when the network is gone', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new Error('offline');
    });
    expect(await fetchExternalJson('https://tiles.example/style.json')).toBeNull();
  });
});
