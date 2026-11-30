import { useQuery } from '@tanstack/react-query';
import { getVehicles, type VehiclesQueryParamsInput } from '@/lib/api';
import { allVehiclesKeys } from '@/lib/queryKeys';

/**
 * Every vehicle matching the filters, not just the first page.
 *
 * The live map was fed the paginated list the table below it uses: with 55
 * vehicles and a page size of 25, thirty of them were missing from the map —
 * silently, since the map has no pagination to hint that more exist. A map that
 * shows some of the fleet is worse than one that says it cannot show it.
 *
 * The API caps `limit` at 100, so this walks pages instead of asking for a
 * bigger one. `MAX_PAGES` is a guard against a runaway loop, not a product
 * decision; `isTruncated` says so out loud when it bites.
 */

const PAGE_SIZE = 100;
const MAX_PAGES = 10;

export function useAllVehicles(
  params: Omit<VehiclesQueryParamsInput, 'page' | 'limit'> = {},
  options: { enabled?: boolean } = {}
) {
  return useQuery({
    queryKey: allVehiclesKeys.list(params),
    enabled: options.enabled ?? true,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
    queryFn: async () => {
      const first = await getVehicles({ ...params, page: 1, limit: PAGE_SIZE });
      const totalPages = first.pagination?.totalPages ?? 1;
      const pages = Math.min(totalPages, MAX_PAGES);

      const rest = await Promise.all(
        Array.from({ length: Math.max(0, pages - 1) }, (_, i) =>
          getVehicles({ ...params, page: i + 2, limit: PAGE_SIZE })
        )
      );

      return {
        data: [...first.data, ...rest.flatMap((r) => r.data)],
        total: first.pagination?.total ?? first.data.length,
        isTruncated: totalPages > MAX_PAGES,
      };
    },
  });
}
