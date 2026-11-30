import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The preferences cache, without a keychain.
 *
 * `storage.ts` keeps the reader's own choices between launches — SecureStore
 * on device, `localStorage` on web — and answers the defaults when a value is
 * corrupt or unreadable rather than crashing the launch over it. The native
 * modules are stubs here; what is asserted is the choice of backend per
 * platform and the never-crash contract.
 */

const stores = vi.hoisted(() => ({ secure: new Map<string, string>() }));

vi.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => stores.secure.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    stores.secure.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    stores.secure.delete(key);
  },
}));

vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));

beforeEach(() => {
  stores.secure.clear();
});

describe('on native', () => {
  it('round-trips through the keychain', async () => {
    const { preferencesStorage } = await import('./storage');
    await preferencesStorage.set('user_preferences', { theme: 'dark' });
    expect(stores.secure.get('user_preferences')).toBe('{"theme":"dark"}');
    expect(await preferencesStorage.get('user_preferences')).toEqual({ theme: 'dark' });
  });

  it('answers null for a corrupt value rather than crashing', async () => {
    const { preferencesStorage } = await import('./storage');
    stores.secure.set('user_preferences', '{broken');
    expect(await preferencesStorage.get('user_preferences')).toBeNull();
  });

  it('removes without complaining', async () => {
    const { preferencesStorage } = await import('./storage');
    await preferencesStorage.set('user_preferences', { theme: 'dark' });
    await preferencesStorage.remove('user_preferences');
    expect(await preferencesStorage.get('user_preferences')).toBeNull();
  });
});
