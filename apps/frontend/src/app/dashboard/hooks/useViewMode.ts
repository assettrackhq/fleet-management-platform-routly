import { useCallback, useMemo } from 'react';
import { useUrlFilters } from '@/lib/urlState';

export type DashboardView = 'map' | 'units' | 'drivers';

const VIEW_STORAGE_KEY = 'routly-dashboard-view';

// `record` and `tab` are here only to be cleared on a switch: a unit's id in
// `?record=` means nothing to the drivers list, which would open a panel
// saying the record is missing.
const VIEW_DEFAULTS = {
  view: undefined as DashboardView | undefined,
  record: undefined as string | undefined,
  tab: undefined as string | undefined,
};

/** A stored or linked view from before the rename. Unknown stays unknown. */
function normalize(raw: string | null | undefined): DashboardView | null {
  if (raw === 'overview') return 'units';
  if (raw === 'byDriver') return 'drivers';
  if (raw === 'map' || raw === 'units' || raw === 'drivers') return raw;
  return null;
}

/**
 * Which of the three views is on screen: the map, the units table, the drivers.
 *
 * Both places, and they answer different questions. The URL wins when it says
 * anything, so a link to the live map opens the live map for whoever follows
 * it. With no view in the URL the reader gets the one they last chose, which is
 * what the stored preference was for and is still right for opening the app in
 * the morning. A stored `overview` from before the rename opens Units rather
 * than being forgotten.
 */
export function useViewMode() {
  const [{ view }, setUrl] = useUrlFilters(VIEW_DEFAULTS);

  const stored = useMemo<DashboardView | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return normalize(window.localStorage.getItem(VIEW_STORAGE_KEY));
    } catch {
      return null;
    }
  }, []);

  const current = normalize(view) ?? stored ?? 'map';

  const setView = useCallback(
    (next: DashboardView) => {
      try {
        window.localStorage.setItem(VIEW_STORAGE_KEY, next);
      } catch {
        /* storage unavailable — the URL still carries it */
      }
      setUrl({ view: next, record: undefined, tab: undefined });
    },
    [setUrl]
  );

  return [current, setView] as const;
}
