import { useQuery } from '@tanstack/react-query';
import { getModuleToggles, type ModuleToggles } from '@/lib/api';
import { moduleKeys } from '@/lib/queryKeys';

/** The stored toggles; the settings page edits them, the rail reads them. */
export function useModuleToggles() {
  return useQuery({
    queryKey: moduleKeys.all,
    queryFn: getModuleToggles,
    // Rarely changes, and it decides what the rail draws — refetching it on
    // every navigation would make the rail flicker for nothing.
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Which modules this fleet uses. Absent means on, so a module added later
 * appears without every organisation having to opt in first.
 */
export function useModules(): { modules: ModuleToggles; isLoading: boolean } {
  const { data, isLoading } = useModuleToggles();
  return { modules: data?.enabled ?? {}, isLoading };
}
