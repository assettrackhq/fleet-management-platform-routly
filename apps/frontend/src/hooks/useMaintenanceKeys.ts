import { useQueryClient } from '@tanstack/react-query';
import type { CostsQuery, PlanFilters, RecordFilters, SummaryQuery } from '@/lib/api';

export const maintenanceKeys = {
  all: ['maintenance'] as const,
  plans: (filters: PlanFilters = {}) => [...maintenanceKeys.all, 'plans', filters] as const,
  records: (filters: RecordFilters = {}) => [...maintenanceKeys.all, 'records', filters] as const,
  record: (id: string) => [...maintenanceKeys.all, 'record', id] as const,
  summary: (query: SummaryQuery = {}) => [...maintenanceKeys.all, 'summary', query] as const,
  costs: (query: CostsQuery) => [...maintenanceKeys.all, 'costs', query] as const,
  templates: () => [...maintenanceKeys.all, 'templates'] as const,
};

/** Everything a write touches, invalidated together. */
export function useInvalidateMaintenance() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: maintenanceKeys.all });
}
