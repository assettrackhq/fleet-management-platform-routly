import type { paths } from '@routly/sdk';
import { useMutation } from '@tanstack/react-query';
import { request, sdk, slowFetch } from '@/lib/api';
import type { BackfillResult } from '@/lib/types';

/**
 * Replays one vehicle's telemetry through its current calculators.
 *
 * Explicit rather than automatic. Recomputing everything whenever a threshold
 * moves makes a fleet's history change under it without anyone asking, and the
 * numbers a tax logbook was built on are exactly the ones that must not.
 *
 * Not a query: it writes, it is slow, and running it twice is a decision rather
 * than a refetch.
 */
export function useBackfill() {
  return useMutation({
    mutationFn: (
      input: paths['/v1/admin/intervals/backfill']['post']['requestBody']['content']['application/json']
    ): Promise<BackfillResult> =>
      request(sdk.POST('/v1/admin/intervals/backfill', { body: input, fetch: slowFetch })),
  });
}
