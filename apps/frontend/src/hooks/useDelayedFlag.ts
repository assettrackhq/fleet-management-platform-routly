import { useEffect, useState } from 'react';

/**
 * True only once `active` has stayed true for `delayMs`.
 *
 * For loading indicators that would otherwise flash. With the route chunk
 * preloaded the data now arrives in 60–100ms, which is the worst possible
 * duration for a spinner: long enough to see, too short to read. The screen
 * reads as blinking rather than loading.
 *
 * Waiting first inverts that. A response that arrives quickly never paints an
 * indicator at all, and one that genuinely takes time still gets it — the
 * component is unmounted before the timer fires in the first case and shows
 * normally in the second.
 *
 * The delay restarts whenever `active` goes false, so a second request does not
 * inherit the first one's elapsed time.
 */
export function useDelayedFlag(active: boolean, delayMs = 200): boolean {
  const [elapsed, setElapsed] = useState(false);

  useEffect(() => {
    if (!active) {
      setElapsed(false);
      return;
    }
    const timer = setTimeout(() => setElapsed(true), delayMs);
    return () => clearTimeout(timer);
  }, [active, delayMs]);

  return active && elapsed;
}
