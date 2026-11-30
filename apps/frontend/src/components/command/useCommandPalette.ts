import { useCallback, useEffect, useState } from 'react';

/**
 * Open state for the palette, and the shortcut that opens it.
 *
 * ⌘K on a Mac, Ctrl+K elsewhere. Both are checked rather than sniffing the
 * platform: a Mac with an external PC keyboard is common in this market, and a
 * shortcut that only works on one of them reads as broken.
 *
 * The listener is on the document because the point of the thing is that it
 * answers from anywhere — including from inside a filter box on a screen that
 * knows nothing about it.
 */
export function useCommandPalette() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'k' || !(event.metaKey || event.ctrlKey)) return;
      // Chrome gives ⌘K to the address bar and Firefox to its search box;
      // both are the wrong answer once the app is in front of you.
      event.preventDefault();
      setIsOpen((open) => !open);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return {
    isOpen,
    open: useCallback(() => setIsOpen(true), []),
    close: useCallback(() => setIsOpen(false), []),
  };
}

/** What the trigger button should show: ⌘K on a Mac, Ctrl K everywhere else. */
export function shortcutHint() {
  const isApple = /mac|iphone|ipad/i.test(globalThis.navigator?.platform ?? '');
  return isApple ? '⌘K' : 'Ctrl K';
}
