import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { request, sdk } from '@/lib/api';
import type { AuditResponse } from '@/lib/types';

/**
 * The audit trail, read-only.
 *
 * There is no write here on purpose: a record the interface can amend answers
 * nothing. Retention is a scheduled delete on the server.
 */

interface AuditParams {
  limit?: number;
  action?: string;
  result?: 'success' | 'failure';
}

/** Keyset pages, newest first: the trail grows by `fetchNextPage`, one cursor at a time. */
export function useAudit(params: AuditParams = {}) {
  return useInfiniteQuery({
    queryKey: ['audit', params],
    // Cast: the screens read the hand-written `AuditEntry` (see lib/types).
    queryFn: ({ pageParam }) =>
      request(
        sdk.GET('/v1/admin/audit', {
          params: { query: { ...params, cursor: pageParam } },
        })
      ) as unknown as Promise<AuditResponse>,
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    select: ({ pages }) => pages.flatMap((page) => page.data),
    // Append-only, so a stale page is never wrong — only behind.
    staleTime: 30 * 1000,
  });
}

export function useAuditActions() {
  return useQuery({
    queryKey: ['audit', 'actions'],
    queryFn: async () => {
      const response = await request(sdk.GET('/v1/admin/audit/actions'));
      return response.actions;
    },
    staleTime: 60 * 60 * 1000,
  });
}
