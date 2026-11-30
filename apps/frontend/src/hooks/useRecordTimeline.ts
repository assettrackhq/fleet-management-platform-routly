import { useInfiniteQuery } from '@tanstack/react-query';
import { getRecordTimeline, type RecordType, type TimelineKind } from '@/lib/api';
import { STALE_SHORT_MS } from '@/lib/constants';
import { recordTimelineKeys } from '@/lib/queryKeys';

/**
 * One record's history as a list that grows downward: creation, field
 * changes, notes and moments, newest first. Cursor pages follow the merged
 * order, so a kind filter restarts from the top rather than continuing
 * another filter's cursor.
 */
export function useRecordTimeline(type: RecordType, id: string | undefined, kind?: TimelineKind) {
  return useInfiniteQuery({
    queryKey: recordTimelineKeys.list(type, id, kind),
    queryFn: ({ pageParam }) =>
      getRecordTimeline(type, id as string, { cursor: pageParam, limit: 50, kind }),
    enabled: Boolean(id),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    staleTime: STALE_SHORT_MS,
  });
}
