import { useQuery } from '@tanstack/react-query';
import { useSearch } from '@tanstack/react-router';
import { getRecordNeighbours } from '@/lib/api';
import { recordNeighbourKeys } from '@/lib/queryKeys';
import { recordHref } from './recordHref';

interface RecordSiblingLinks {
  previousHref: string | null;
  nextHref: string | null;
  /** 1-based place in the list, and the list's length. */
  position: number;
  total: number;
}

/**
 * Previous/next across the list the reader came from, when they came from
 * one: row links carry `?list=` (see `recordList`), and the server answers
 * where this record sits in it. Without a list, or for a record the list's
 * filters no longer hold, there is nothing to walk and this answers null.
 *
 * Non-strict on purpose: the pager is decorative, and a route the test router
 * never declared must not take the whole page down with it.
 */
export function useRecordSiblings(type: 'vehicle' | 'trip', id: string): RecordSiblingLinks | null {
  const { list } = useSearch({ strict: false }) as { list?: string };
  const { data } = useQuery({
    queryKey: recordNeighbourKeys.list(type, id, list),
    queryFn: () => getRecordNeighbours(type, id, list ?? ''),
    enabled: Boolean(list),
    staleTime: 30_000,
  });

  if (!list || !data || data.position === null) return null;
  if (!data.previousId && !data.nextId) return null;
  const href = (sibling: string) => recordHref(type, sibling, { list });
  return {
    previousHref: data.previousId ? href(data.previousId) : null,
    nextHref: data.nextId ? href(data.nextId) : null,
    position: data.position,
    total: data.total,
  };
}
