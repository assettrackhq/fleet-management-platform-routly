import { useState } from 'react';

/**
 * Run `reset` during render when any of `deps` changes identity.
 *
 * This exists because seven screens wrote the same thing as an effect:
 *
 * ```ts
 * useEffect(() => { setPage(1) }, [debouncedSearch, statusFilter])
 * ```
 *
 * which renders the old page number once with the new filters, then renders
 * again. On a list that is a wasted round trip — page 3 of a search nobody is
 * running any more — and it is why `react-hooks/set-state-in-effect` objects.
 *
 * Adjusting state during render is the pattern React documents for exactly
 * this: the component re-renders before the browser paints, so the intermediate
 * value never reaches the screen and never reaches a query.
 *
 * Comparison is `Object.is` on each dep, so pass primitives or memoised values —
 * a fresh object literal every render would reset forever. That is the same
 * contract a dependency array already has.
 */
export function useResetOnChange(deps: readonly unknown[], reset: () => void): void {
  const [previous, setPrevious] = useState(deps);

  const changed =
    previous.length !== deps.length || deps.some((dep, i) => !Object.is(dep, previous[i]));

  if (changed) {
    setPrevious(deps);
    reset();
  }
}
