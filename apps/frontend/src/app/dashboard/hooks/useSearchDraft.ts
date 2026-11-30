import { useEffect, useRef, useState } from 'react';
import { SEARCH_DEBOUNCE_MS } from '@/lib/constants';

/**
 * The box shows what is being typed; the URL learns it a pause later. Writing
 * every keystroke to the address bar makes it flicker and asks the router for
 * a route match per character — the same reason `useListQuery` is built this
 * way for the list screens.
 *
 * @param committed what the URL holds now
 * @param commit writes a settled draft back to the URL
 */
export function useSearchDraft(committed: string, commit: (search: string) => void) {
  const [search, setSearch] = useState(committed);
  const committedSearch = useRef(committed);

  useEffect(() => {
    if (committed === committedSearch.current) return;
    committedSearch.current = committed;
    setSearch(committed);
  }, [committed]);

  useEffect(() => {
    if (search === committedSearch.current) return;
    const timer = setTimeout(() => {
      committedSearch.current = search;
      commit(search);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search, commit]);

  return [search, setSearch] as const;
}
