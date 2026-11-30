// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installStaleChunkRecovery } from '../staleChunkRecovery';

/**
 * The failure this guards against: a deploy replaces the hashed route chunks
 * while a tab is open, so the next navigation asks for a filename that is gone.
 */
describe('stale chunk recovery', () => {
  let reload: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    reload = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, reload },
    });
    sessionStorage.clear();
    installStaleChunkRecovery();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const rejectWith = (reason: unknown) => {
    const event = new Event('unhandledrejection') as Event & { reason: unknown };
    event.reason = reason;
    window.dispatchEvent(event);
  };

  it('reloads when a route chunk can no longer be fetched', () => {
    rejectWith(
      new TypeError(
        'Failed to fetch dynamically imported module: https://fms.example/assets/index.lazy-abc.js'
      )
    );
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('reloads on the Firefox wording of the same failure', () => {
    rejectWith(new TypeError('error loading dynamically imported module'));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("reloads on Vite's preload signal", () => {
    window.dispatchEvent(new Event('vite:preloadError', { cancelable: true }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('leaves unrelated rejections alone', () => {
    rejectWith(new Error('Request failed with status 500'));
    expect(reload).not.toHaveBeenCalled();
  });

  it('reloads only once, so a genuinely missing chunk cannot loop the tab', () => {
    rejectWith(new TypeError('Failed to fetch dynamically imported module'));
    rejectWith(new TypeError('Failed to fetch dynamically imported module'));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('is willing to try again once the cooldown has passed', () => {
    vi.useFakeTimers();
    rejectWith(new TypeError('Failed to fetch dynamically imported module'));
    vi.advanceTimersByTime(11_000);
    rejectWith(new TypeError('Failed to fetch dynamically imported module'));
    expect(reload).toHaveBeenCalledTimes(2);
  });
});
