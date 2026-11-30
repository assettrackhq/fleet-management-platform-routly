import { useQuery } from '@tanstack/react-query';
import { groupsApi } from '@/api';

/** Groups exist to filter the fleet by, and change about as often as the depot does. */
export function useGroups() {
  return useQuery({
    queryKey: ['groups', 'list'],
    queryFn: () => groupsApi.getAll(),
    staleTime: 10 * 60 * 1000,
  });
}
