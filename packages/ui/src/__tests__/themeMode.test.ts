import { afterEach, describe, expect, it } from 'vitest';
import { ago } from '../ago';
import { applyThemeClass, readStoredTheme, THEME_STORAGE_KEY, type ThemeMode } from '../themeMode';

/**
 * The light/dark core both web surfaces share. The product reads the same
 * preference per origin as the console, so the key and the fallback are pinned
 * here rather than in either app.
 */
describe('readStoredTheme', () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it('reads a stored mode', () => {
    for (const mode of ['light', 'dark', 'system'] as ThemeMode[]) {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
      expect(readStoredTheme()).toBe(mode);
    }
  });

  it('falls back rather than trusting a stranger value', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'brand-dark');
    expect(readStoredTheme()).toBe('dark');
    expect(readStoredTheme('light')).toBe('light');
  });

  it('falls back when nothing is stored', () => {
    expect(readStoredTheme()).toBe('dark');
    expect(readStoredTheme('light')).toBe('light');
  });
});

describe('applyThemeClass', () => {
  it('keeps exactly one mode class on the root', () => {
    applyThemeClass('light');
    expect(document.documentElement.classList.contains('light')).toBe(true);

    applyThemeClass('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.classList.contains('light')).toBe(false);
  });
});

describe('ago', () => {
  it('says how long ago in words', () => {
    const hour = new Date(Date.now() - 3_600_000).toISOString();
    expect(ago(hour)).toMatch(/hour ago$/);
  });
});
