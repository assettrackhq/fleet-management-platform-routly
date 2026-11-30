import { useLocation, useNavigate } from '@tanstack/react-router';
import { useCallback, useMemo } from 'react';

/**
 * ABOUTME: Filter state that lives in the URL instead of in a component.
 * ABOUTME: One `useState`-shaped hook, so adopting it is a one-line change per page.
 *
 * WHY THIS EXISTS
 *
 * Every screen in this product is a question about a fleet — September's fuel
 * for the cold-chain group, this week's harsh braking for one driver — and
 * without this the answer is unreachable from anywhere but the tab you asked it
 * in. Period, search, status, group, sort, page and every date range living in
 * `useState` has three consequences, all of them daily:
 *
 *   - A dispatcher cannot send a colleague what they are looking at. The
 *     address bar says `/dashboard/fuel` no matter what is on screen.
 *   - Nothing can be bookmarked. The Monday-morning view has to be rebuilt
 *     by hand every Monday morning.
 *   - Back breaks in the way that matters most: open a trip from a filtered
 *     logbook, press Back, and the filters are gone, because the list never
 *     told the history stack it had any.
 *
 * WHAT GOES IN THE URL AND WHAT DOES NOT
 *
 * Anything that changes what is being asked: filters, a date range, a search,
 * a sort, a page number, which tab is open. Not anything about what the
 * operator is doing to it — an open modal, the row being edited, the row being
 * deleted. A link to "the fleet, filtered to Warsaw" is useful; a link to
 * "the fleet, with the delete dialog open on a vehicle that may since have
 * been deleted" is not, and restoring one from a URL is a way to act on stale
 * identity.
 *
 * WHY REPLACE AND NOT PUSH
 *
 * A filter change rewrites the current history entry. Pushing would put every
 * keystroke of a search and every click of a select into the back stack, so
 * leaving a screen would mean pressing Back eleven times. The entry the reader
 * navigated to still pushes — that is the router's job, not this file's — so
 * Back from a trip lands on the logbook as they had it, which is the whole
 * point.
 */

/** What survives a trip through a query string. */
type SearchValue = string | number | boolean | undefined;
export type SearchRecord = Record<string, SearchValue>;

/**
 * Only what differs from the default reaches the URL.
 *
 * Otherwise the address bar carries the schema rather than the question —
 * `?status=all&group=all&page=1&sort=name&dir=asc` for a fleet nobody has
 * filtered — and a link is unreadable before it is even useful. It also means
 * a default can be changed later without every stored link pinning the old one.
 */
export function pruneDefaults(value: SearchRecord, defaults: SearchRecord): SearchRecord {
  const out: SearchRecord = {};
  for (const key of Object.keys(value)) {
    const next = value[key];
    if (next === undefined || next === '' || next === defaults[key]) continue;
    out[key] = next;
  }
  return out;
}

/** Drops what the URL simply did not carry, so a default can show through. */
function definedOnly(value: SearchRecord): SearchRecord {
  const out: SearchRecord = {};
  for (const key of Object.keys(value)) {
    const next = value[key];
    if (next === undefined || next === '') continue;
    out[key] = next;
  }
  return out;
}

type SetFilters<T> = (next: Partial<T> | ((previous: T) => Partial<T>)) => void;

/**
 * `useState`, with the URL as the state.
 *
 * Shaped this way on purpose: a page adopts it by swapping one `useState` line,
 * and every `value={filters} onChange={setFilters}` below it keeps working. The
 * returned object is always complete — the defaults merged under whatever the
 * URL carries — so nothing downstream has to know a field was omitted.
 *
 * `defaults` must be stable across renders (a module constant, or `useMemo`
 * with no dependencies for a range that is computed once). A fresh object each
 * render would re-prune and re-navigate on every pass.
 *
 * The constraint is `object` rather than `SearchRecord` so a caller can pass
 * the interface it already has — `FuelFiltersValue`, `EcoFiltersValue`. An
 * interface has no implicit index signature in TypeScript, so constraining to
 * a `Record` would have meant either widening every filter type in the app or
 * declaring one at each call site, and both of those trade the caller's real
 * type for the helper's convenience. The values still have to survive a query
 * string; that is what the route's `validateSearch` is for.
 */
export function useUrlFilters<T extends object>(defaults: T): [T, SetFilters<T>] {
  // Read off the location rather than through `useSearch`, which wants to be
  // told which route it is on. This hook is called from `app/`, where a page
  // component does not import its own route file, and the answer is the same
  // object either way: the router has already run the route's `validateSearch`
  // over it by the time it lands here. `defaults` supplies the typing.
  const search = useLocation().search as SearchRecord;
  const navigate = useNavigate();

  const value = useMemo(() => ({ ...defaults, ...definedOnly(search) }) as T, [defaults, search]);

  const set = useCallback<SetFilters<T>>(
    (next) => {
      const patch = typeof next === 'function' ? next(value) : next;
      const merged = { ...value, ...patch } as SearchRecord;
      navigate({
        // The router's `search` updater is typed against the union of every
        // route's params, which a generic helper cannot name. The runtime
        // contract is the route's `validateSearch`; this cast is the one place
        // the two meet.
        search: (() => pruneDefaults(merged, defaults as SearchRecord)) as never,
        replace: true,
      });
    },
    [navigate, value, defaults]
  );

  return [value, set];
}

/**
 * A multi-select in a URL: `?type=BUSINESS,PERSONAL`.
 *
 * Not the router's own encoding, which JSON-stringifies anything that is not a
 * string and would put `?vehicle=%5B%22a1%22%2C%22b2%22%5D` in a link somebody
 * is expected to paste into a message. A comma-joined list reads as a list.
 */
export function parseList(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

/** The inverse. Empty becomes `undefined`, which `pruneDefaults` then drops. */
export function formatList(values: readonly string[] | undefined): string | undefined {
  if (!values || values.length === 0) return undefined;
  return values.join(',');
}

export { searchSchema, urlField } from './urlSchema';
