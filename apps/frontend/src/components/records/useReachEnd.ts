import { useEffect, useState } from 'react';
import type { RecordInfinite, RecordPaging } from './types';

/**
 * Asks for the next page when the sentinel scrolls into view. Returns the
 * callback ref to put on the element that marks the end of the list.
 *
 * A table scrolls inside its own box, so that box is the root; a phone's card
 * list scrolls with the page, so the viewport is.
 */
export function useReachEnd(paging: RecordPaging | RecordInfinite, cards: boolean) {
  const [sentinel, setSentinel] = useState<Element | null>(null);

  useEffect(() => {
    if (paging.mode !== 'infinite' || !paging.hasMore) return;
    // Old browsers and jsdom have none; the list then stops at its first page.
    if (typeof IntersectionObserver === 'undefined') return;
    if (!sentinel) return;
    // The viewport as a root would see the end of a short table page as always reached.
    const root = cards ? null : (sentinel.closest('table')?.parentElement ?? null);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) paging.onReachEnd();
      },
      { root, rootMargin: '400px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [paging, sentinel, cards]);

  return setSentinel;
}
