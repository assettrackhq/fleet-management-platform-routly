import { useQuery } from '@tanstack/react-query';
import { driversApi } from '@/api';

const driverKeys = {
  all: ['drivers'] as const,
  lists: () => [...driverKeys.all, 'list'] as const,
  detail: (id: string) => [...driverKeys.all, 'detail', id] as const,
};

/**
 * The whole roster, for the fleet screen, which filters it in memory the way
 * it filters the vehicles beside it. See `api/paging`.
 */
export function useWholeRoster(enabled = true) {
  return useQuery({
    queryKey: [...driverKeys.lists(), 'every'] as const,
    queryFn: () => driversApi.getEvery(),
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function useDriver(id: string) {
  return useQuery({
    queryKey: driverKeys.detail(id),
    queryFn: () => driversApi.getById(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
}
