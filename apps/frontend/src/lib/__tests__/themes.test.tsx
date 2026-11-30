import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useTheme } from '@/hooks/useTheme';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { DEFAULT_THEME_ID, isThemeId, THEME_IDS, THEME_OPTIONS } from '../themes';

/**
 * What can actually go wrong with two palette axes, asserted on behaviour
 * rather than on the stylesheet's text.
 *
 * Reading `@routly/tokens/themes.css` here was the first attempt, so the
 * registry and the CSS could be checked against each other. Vite's CSS plugin claims `.css`
 * before `?raw` sees it and hands the test an empty string — `index.html?raw`
 * works in `bootShell.test.ts` only because it is not CSS. So drift between the
 * two lists stays uncovered; what is covered is the damage it does, which is
 * `data-theme` carrying a name no rule matches.
 */

/**
 * Node 26 defines a global `localStorage` that is undefined unless the runtime
 * is started with `--localstorage-file`, and it shadows the one jsdom puts on
 * `window`. The provider reads storage inside a try/catch and copes, but these
 * tests are about what it remembers, so they bring their own.
 */
function installStorage() {
  const store = new Map<string, string>();
  const stub: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key) => store.get(key) ?? null,
    key: (index) => [...store.keys()][index] ?? null,
    removeItem: (key) => void store.delete(key),
    setItem: (key, value) => void store.set(key, String(value)),
  };
  vi.stubGlobal('localStorage', stub);
  Object.defineProperty(window, 'localStorage', { value: stub, configurable: true });
  return stub;
}

let storage: Storage;

/**
 * `renderHook` rather than a hand-rolled probe component: writing the context
 * value out to an outer object during render is a side effect in render, which
 * is the thing the React Compiler rules exist to stop — including in tests.
 */
function renderWithProvider() {
  return renderHook(() => useTheme(), { wrapper: ThemeProvider });
}

describe('palette registry', () => {
  it('states each palette once', () => {
    expect(new Set(THEME_IDS).size).toBe(THEME_IDS.length);
  });

  it('offers a swatch for both modes on every palette', () => {
    for (const option of THEME_OPTIONS) {
      expect(option.swatchLight, `${option.id} light swatch`).toMatch(/^oklch\(/);
      expect(option.swatchDark, `${option.id} dark swatch`).toMatch(/^oklch\(/);
    }
  });

  it('recognises its own ids and rejects anything else', () => {
    expect(isThemeId('ocean')).toBe(true);
    expect(isThemeId(DEFAULT_THEME_ID)).toBe(true);
    expect(isThemeId('tangerine')).toBe(false);
    expect(isThemeId(null)).toBe(false);
    expect(isThemeId(42)).toBe(false);
  });
});

describe('palette application', () => {
  beforeEach(() => {
    storage = installStorage();
    storage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.documentElement.removeAttribute('data-theme');
  });

  it('leaves the attribute off for the default palette', () => {
    // The default is the base tokens untouched. Setting `data-theme="default"`
    // would look harmless and match no rule at all.
    renderWithProvider();
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });

  it('puts the chosen palette on the document', () => {
    const view = renderWithProvider();
    act(() => view.result.current.setPalette('ocean'));
    expect(document.documentElement.getAttribute('data-theme')).toBe('ocean');
  });

  it('takes the attribute off again when returning to the default', () => {
    const view = renderWithProvider();
    act(() => view.result.current.setPalette('crimson'));
    act(() => view.result.current.setPalette(DEFAULT_THEME_ID));
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });

  it('remembers the palette across a reload', () => {
    const first = renderWithProvider();
    act(() => first.result.current.setPalette('amber'));
    first.unmount();

    const second = renderWithProvider();
    expect(second.result.current.palette).toBe('amber');
    expect(document.documentElement.getAttribute('data-theme')).toBe('amber');
  });

  it('ignores a palette name it no longer offers', () => {
    // A palette dropped in a release must not leave every returning user with
    // an attribute nothing matches.
    storage.setItem('routly-palette', 'tangerine');
    const view = renderWithProvider();
    expect(view.result.current.palette).toBe(DEFAULT_THEME_ID);
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });

  it('keeps the palette and the light/dark mode independent', () => {
    const view = renderWithProvider();
    act(() => view.result.current.setPalette('indigo'));
    act(() => view.result.current.setTheme('light'));

    expect(document.documentElement.getAttribute('data-theme')).toBe('indigo');
    expect(document.documentElement.classList.contains('light')).toBe(true);

    act(() => view.result.current.setTheme('dark'));
    expect(document.documentElement.getAttribute('data-theme')).toBe('indigo');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});
