import { useCallback, useMemo, useState } from 'react';

/**
 * The person's own arrangement of the workspace: the order they put the
 * entries in, and the ones they took out.
 *
 * Keyed by route rather than by position, so an entry the product adds later
 * lands at the end of an arranged list instead of shifting everything after
 * it, and an entry the role or a switched-off module hides simply drops out.
 */

// note: kept in this browser's localStorage, so it does not follow the person
// to another device; a column on UserPreferences is the upgrade path.
const STORAGE_KEY = 'routly:sidebar-workspace';

export interface WorkspaceLayout {
  order: string[];
  hidden: string[];
}

const EMPTY: WorkspaceLayout = { order: [], hidden: [] };

const strings = (value: unknown) =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

function read(): WorkspaceLayout {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return EMPTY;
    const { order, hidden } = parsed as Record<string, unknown>;
    return { order: strings(order), hidden: strings(hidden) };
  } catch {
    // Unreadable or blocked storage: the default layout is the right answer.
    return EMPTY;
  }
}

function write(layout: WorkspaceLayout) {
  try {
    if (layout.order.length || layout.hidden.length) {
      globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(layout));
    } else {
      globalThis.localStorage?.removeItem(STORAGE_KEY);
    }
  } catch {
    // A private window can refuse the write; the layout still holds for the session.
  }
}

/** Entries in the arranged order, split into what the rail shows and what it does not. */
export function arrange<T extends { to: string }>(entries: T[], layout: WorkspaceLayout) {
  const rank = (to: string) => {
    const index = layout.order.indexOf(to);
    return index === -1 ? Number.MAX_SAFE_INTEGER : index;
  };
  // Stable, so entries the layout never placed keep the product's own order.
  const sorted = [...entries].sort((a, b) => rank(a.to) - rank(b.to));
  const hidden = new Set(layout.hidden);
  return {
    shown: sorted.filter((entry) => !hidden.has(entry.to)),
    hidden: sorted.filter((entry) => hidden.has(entry.to)),
  };
}

/** Moves `to` so it sits at `index` among the shown entries. */
export function placeAt(shown: string[], to: string, index: number): string[] {
  const rest = shown.filter((item) => item !== to);
  const clamped = Math.max(0, Math.min(index, rest.length));
  return [...rest.slice(0, clamped), to, ...rest.slice(clamped)];
}

export function useWorkspaceLayout<T extends { to: string }>(entries: T[]) {
  const [layout, setLayout] = useState(read);
  const arranged = useMemo(() => arrange(entries, layout), [entries, layout]);

  const update = useCallback((next: WorkspaceLayout) => {
    setLayout(next);
    write(next);
  }, []);

  const shownRoutes = arranged.shown.map((entry) => entry.to);
  const hiddenRoutes = arranged.hidden.map((entry) => entry.to);

  return {
    ...arranged,
    isArranged: layout.order.length > 0 || layout.hidden.length > 0,
    place: (to: string, index: number) =>
      update({
        order: [...placeAt(shownRoutes, to, index), ...hiddenRoutes],
        hidden: layout.hidden,
      }),
    move: (to: string, delta: number) =>
      update({
        order: [...placeAt(shownRoutes, to, shownRoutes.indexOf(to) + delta), ...hiddenRoutes],
        hidden: layout.hidden,
      }),
    hide: (to: string) =>
      update({ order: [...shownRoutes, ...hiddenRoutes], hidden: [...layout.hidden, to] }),
    show: (to: string) =>
      update({
        order: [...shownRoutes, to, ...hiddenRoutes.filter((item) => item !== to)],
        hidden: layout.hidden.filter((item) => item !== to),
      }),
    reset: () => update(EMPTY),
  };
}
