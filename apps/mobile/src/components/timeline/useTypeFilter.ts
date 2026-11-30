import { useCallback, useMemo, useState } from 'react';

/**
 * Which kinds of thing the timeline is showing.
 *
 * An empty set means everything, rather than nothing. That is the only choice
 * that makes the control honest: a filter whose empty state hides the whole
 * list would open on a blank screen, and one that starts with all twenty
 * ticked makes "clear" mean "show nothing" — which nobody has ever wanted from
 * a filter.
 */
export function useTypeFilter() {
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set<string>());

  const toggle = useCallback((value: string) => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (!next.delete(value)) next.add(value);
      return next;
    });
  }, []);

  /** Takes the whole group, or — when it is already whole — leaves it. */
  const toggleFamily = useCallback((types: readonly string[]) => {
    setSelected((previous) => {
      const next = new Set(previous);
      const isWhole = types.every((type) => next.has(type));
      for (const type of types) {
        if (isWhole) next.delete(type);
        else next.add(type);
      }
      return next;
    });
  }, []);

  const clear = useCallback(() => setSelected(new Set<string>()), []);

  return useMemo(
    () => ({ selected, toggle, toggleFamily, clear }),
    [selected, toggle, toggleFamily, clear]
  );
}
