import { type InfiniteData, keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { getEventsJournal, type JournalQuery, type JournalResponse } from '@/lib/api';
import { journalKeys } from '@/lib/queryKeys';

const flattenJournal = ({ pages }: InfiniteData<JournalResponse, string | undefined>) =>
  pages.flatMap((page) => page.data);

/**
 * The fleet events journal as one list that grows by `fetchNextPage`, newest
 * first, one keyset cursor at a time. The rows already loaded stay on screen
 * while a changed filter loads, so it does not flash an empty table.
 */
export function useEventsJournal(query: JournalQuery, options?: { enabled?: boolean }) {
  return useInfiniteQuery({
    queryKey: journalKeys.list(query),
    queryFn: ({ pageParam }) => getEventsJournal({ ...query, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    select: flattenJournal,
    enabled: options?.enabled ?? true,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });
}
