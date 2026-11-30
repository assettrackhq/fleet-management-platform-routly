import { useCallback, useEffect, useRef, useState } from 'react';
import { type SearchRecord, useUrlFilters } from '@/lib/urlState';

/**
 * ABOUTME: A list screen's query — debounced search, page, filters — kept in the URL.
 * ABOUTME: Replaces the same twenty lines that had been copied into five hooks.
 *
 * WHAT IT REPLACES
 *
 * Drivers, vehicle management, geofences, event categories and event types each
 * carried their own copy of this: two pieces of state for one search box, a
 * 300ms `useEffect` to move one into the other, a `useResetOnChange` to put the
 * pager back to one, and a page number. Five copies, none of them in the URL,
 * and they had already drifted — geofences resets its page on three filters,
 * event types has no pager at all and so silently shows page one of its
 * matches for ever.
 *
 * WHY THE SEARCH BOX STILL HAS LOCAL STATE
 *
 * Because the URL is a bad place to put a keystroke. Writing on every character
 * makes the address bar flicker, and — since each write is a router navigation
 * — asks the router to re-run a route match per letter typed. The input shows
 * `searchDraft` immediately; the URL learns about it once the typing stops. The
 * effect runs the other way too, so Back, Forward and a pasted link all put the
 * right text back in the box rather than leaving it showing the old query.
 */
interface ListQuery extends SearchRecord {
  search: string;
  page: number;
}

export function useListQuery<T extends ListQuery>(defaults: T) {
  const [filters, patch] = useUrlFilters<T>(defaults);
  const [searchDraft, setSearchDraft] = useState(filters.search);

  // What the URL last agreed with. Without it the two effects below would feed
  // each other: a commit changes `filters.search`, which would look to the
  // other effect like an external change and push it back into the draft.
  const committed = useRef(filters.search);

  // URL → box. Back, Forward, and opening somebody else's link.
  useEffect(() => {
    if (filters.search === committed.current) return;
    committed.current = filters.search;
    setSearchDraft(filters.search);
  }, [filters.search]);

  // Box → URL, once the typing stops. A new query is always page one: page
  // nine of the previous search is not a page of this one.
  useEffect(() => {
    if (searchDraft === committed.current) return;
    const timer = setTimeout(() => {
      committed.current = searchDraft;
      patch({ search: searchDraft, page: 1 } as Partial<T>);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchDraft, patch]);

  /** Any other filter. Resets the pager for the same reason a search does. */
  const setFilters = useCallback(
    (next: Partial<T>) => patch({ ...next, page: 1 } as Partial<T>),
    [patch]
  );

  const setPage = useCallback((page: number) => patch({ page } as Partial<T>), [patch]);

  return { filters, searchDraft, setSearchDraft, setFilters, setPage };
}
