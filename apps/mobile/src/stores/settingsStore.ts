import { create } from 'zustand';
import i18n, { deviceLanguage, type LanguageCode } from '@/i18n';
import { preferencesStorage, STORAGE_KEYS } from '@/lib/storage';
import type { UserPreferences } from '@/types';

type Theme = 'system' | 'light' | 'dark';
type DistanceUnit = 'km' | 'mi';
type VolumeUnit = 'L' | 'gal';

interface SettingsState {
  // State: what the reader chose on this device. Server data lives in React
  // Query, ephemeral UI state lives in the components — this store holds
  // neither, only the preferences that survive a restart.
  theme: Theme;
  language: LanguageCode;
  distanceUnit: DistanceUnit;
  volumeUnit: VolumeUnit;
  pushEnabled: boolean;

  // Actions
  setTheme: (theme: Theme) => void;
  setLanguage: (language: LanguageCode) => void;
  setDistanceUnit: (unit: DistanceUnit) => void;
  setVolumeUnit: (unit: VolumeUnit) => void;
  setPushEnabled: (enabled: boolean) => void;
  loadFromPreferences: (prefs: UserPreferences) => void;
  loadFromCache: () => Promise<void>;
  saveToCache: () => void;
}

const defaultSettings = {
  theme: 'system' as Theme,
  // What the phone reads, until someone says otherwise in settings.
  language: deviceLanguage(),
  distanceUnit: 'km' as DistanceUnit,
  volumeUnit: 'L' as VolumeUnit,
  pushEnabled: true,
};

export const useSettingsStore = create<SettingsState>((set, get) => ({
  // Initial state
  ...defaultSettings,

  // Set theme
  setTheme: (theme) => {
    set({ theme });
    get().saveToCache();
  },

  // The store is the one place a choice is made, so it is also where i18next
  // is told about it; nothing else has to remember to.
  setLanguage: (language) => {
    set({ language });
    void i18n.changeLanguage(language);
    get().saveToCache();
  },

  // Set distance unit
  setDistanceUnit: (distanceUnit) => {
    set({ distanceUnit });
    get().saveToCache();
  },

  // Set volume unit
  setVolumeUnit: (volumeUnit) => {
    set({ volumeUnit });
    get().saveToCache();
  },

  // Set push enabled
  setPushEnabled: (pushEnabled) => {
    set({ pushEnabled });
    get().saveToCache();
  },

  // Load from user preferences (from API). The API has no theme setting and no
  // push channel, so those stay local to the device.
  loadFromPreferences: (prefs) => {
    set({
      distanceUnit: prefs.distanceUnit === 'mi' ? 'mi' : 'km',
      volumeUnit: prefs.volumeUnit === 'gal' ? 'gal' : 'L',
    });
    get().saveToCache();
  },

  // What the user chose last time. Reading is async because the store behind it
  // is; the defaults are in place until it answers. Only known keys are read
  // back: older builds cached fields this store no longer keeps.
  loadFromCache: async () => {
    const cached = await preferencesStorage.get<Partial<typeof defaultSettings>>(
      STORAGE_KEYS.USER_PREFERENCES
    );
    if (!cached) return;
    const { theme, language, distanceUnit, volumeUnit, pushEnabled } = cached;
    set({
      ...(theme !== undefined ? { theme } : null),
      ...(language !== undefined ? { language } : null),
      ...(distanceUnit !== undefined ? { distanceUnit } : null),
      ...(volumeUnit !== undefined ? { volumeUnit } : null),
      ...(pushEnabled !== undefined ? { pushEnabled } : null),
    });
    // The stored choice was made before i18next initialised from the device.
    if (language) void i18n.changeLanguage(language);
  },

  saveToCache: () => {
    const { theme, language, distanceUnit, volumeUnit, pushEnabled } = get();
    void preferencesStorage.set(STORAGE_KEYS.USER_PREFERENCES, {
      theme,
      language,
      distanceUnit,
      volumeUnit,
      pushEnabled,
    });
  },
}));
