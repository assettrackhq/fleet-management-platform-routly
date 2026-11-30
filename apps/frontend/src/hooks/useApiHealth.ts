import { useQuery } from '@tanstack/react-query';
import { checkApiHealth } from '@/lib/api';
import { apiHealthKeys } from '@/lib/queryKeys';

/**
 * Hook to check API health status
 * Used by connection monitor
 */
export function useApiHealth(options?: { enabled?: boolean; refetchInterval?: number }) {
  return useQuery({
    queryKey: apiHealthKeys.all,
    queryFn: checkApiHealth,
    staleTime: 10 * 1000, // 10 seconds
    refetchInterval: options?.refetchInterval ?? 30 * 1000, // Check every 30 seconds
    enabled: options?.enabled ?? true,
    retry: false, // Don't retry on failure
  });
}
