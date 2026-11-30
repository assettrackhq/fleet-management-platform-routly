import { useEffect, useState } from 'react';

/**
 * A value that lags behind, on purpose.
 *
 * Typing into the fleet search moved the filter on every keystroke, and each
 * one re-ran the filter and re-rendered the list under it. On a demo fleet of
 * twenty-eight that is invisible; on a real one of several hundred it is the
 * difference between a field that types and a field that stutters.
 *
 * The input itself stays controlled by the immediate value — a search box that
 * lags its own characters is worse than a slow list.
 */
export function useDebounced<T>(value: T, delayMs = 200): T {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return settled;
}
