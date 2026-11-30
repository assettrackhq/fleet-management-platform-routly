// ABOUTME: Subscribe to a CSS media query from React, for the cases CSS cannot answer.
// ABOUTME: Used where a phone needs a different component, not a different stylesheet.

import { useSyncExternalStore } from 'react';

/**
 * Read a media query as state.
 *
 * Prefer plain Tailwind breakpoints. Reach for this only when the two layouts
 * are different *components* rather than the same markup styled differently —
 * a table of sixty rows and a list of sixty cards should not both be built and
 * one of them hidden, which is what `hidden md:block` would do.
 *
 * `useSyncExternalStore` rather than `useState` + `useEffect`: the effect
 * version renders once with the wrong answer and corrects itself, which on a
 * phone is a visible flash of the desktop layout.
 */
function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    // Server/prerender has no viewport. Answering false means "not narrow",
    // so anything rendered without a browser gets the desktop layout.
    () => false
  );
}

/**
 * Narrower than a twelve-column drag grid can honestly carry.
 *
 * A card is four columns at its narrowest, so a 768px window gave it 245px and
 * its title 75px — "Trips this month" clipped to "Trips this m…". Four columns
 * need roughly 300px before the title fits, which puts the floor at a 900px
 * container; 1024 is the breakpoint above it.
 */
export const useIsCompact = () => useMediaQuery('(max-width: 1023px)');

/** A phone: Tailwind's `sm` and below, where side columns fold away behind a toggle. */
export const useIsPhone = () => useMediaQuery('(max-width: 639px)');

/** Below `md`, where the shell switches to the phone layout (bottom nav, sheets). */
export const useIsNarrow = () => useMediaQuery('(max-width: 767px)');

/** The main pointer is a finger: copy says tap, not click. */
export const useIsTouch = () => useMediaQuery('(pointer: coarse)');
