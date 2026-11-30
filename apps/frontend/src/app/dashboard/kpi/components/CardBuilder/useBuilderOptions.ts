import { useQuery } from '@tanstack/react-query';
import { getDrivers, getGroups, getVehicles } from '@/lib/api';
import { kpiKeys } from '@/lib/queryKeys';

const STALE_MS = 5 * 60 * 1000;

/** Every vehicle, group and driver the card builder can filter by. */
export function useBuilderOptions() {
  const { data: vehiclesData } = useQuery({
    queryKey: kpiKeys.builder('vehicles'),
    queryFn: async () => fetchAllPages(async (page, limit) => getVehicles({ page, limit })),
    staleTime: STALE_MS,
  });
  const { data: groupsData } = useQuery({
    queryKey: kpiKeys.builder('groups'),
    queryFn: async () => fetchAllPages(async (page, limit) => getGroups({ page, limit })),
    staleTime: STALE_MS,
  });
  const { data: driversData } = useQuery({
    queryKey: kpiKeys.builder('drivers'),
    queryFn: async () => fetchAllPages(async (page, limit) => getDrivers({ page, limit })),
    staleTime: STALE_MS,
  });
  return { vehiclesData, groupsData, driversData };
}

const PAGE_SIZE = 100;
const MAX_PAGES = 50;

async function fetchAllPages<T extends { id: string }>(
  fetchPage: (
    page: number,
    limit: number
  ) => Promise<{
    data: T[];
    pagination: { totalPages: number };
  }>
): Promise<T[]> {
  let page = 1;
  let totalPages = 1;
  const items: T[] = [];

  while (page <= totalPages && page <= MAX_PAGES) {
    const response = await fetchPage(page, PAGE_SIZE);
    items.push(...response.data);
    totalPages = response.pagination.totalPages;
    page += 1;
  }

  return dedupeById(items);
}

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}
