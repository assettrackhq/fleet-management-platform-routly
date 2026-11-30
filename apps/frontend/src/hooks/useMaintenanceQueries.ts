import { useQuery } from '@tanstack/react-query';
import {
  type CostsQuery,
  getMaintenanceCosts,
  getMaintenancePlans,
  getMaintenanceRecord,
  getMaintenanceRecords,
  getMaintenanceSummary,
  getMaintenanceTemplates,
  type PlanFilters,
  type RecordFilters,
  type SummaryQuery,
} from '@/lib/api';
import { STALE_MEDIUM_MS } from '@/lib/constants';
import { maintenanceKeys } from './useMaintenanceKeys';

/** Counters, the worst standings and the latest rows, in one call. */
export function useMaintenanceSummary(query: SummaryQuery = {}, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: maintenanceKeys.summary(query),
    queryFn: () => getMaintenanceSummary(query),
    staleTime: STALE_MEDIUM_MS,
    ...options,
  });
}

/**
 * The plans and where each one stands.
 *
 * A minute is long enough: the status moves with the odometer, which moves with
 * telemetry, and no fleet needs the screen to flicker between due and overdue
 * while somebody reads it.
 */
export function useMaintenancePlans(filters: PlanFilters = {}) {
  return useQuery({
    queryKey: maintenanceKeys.plans(filters),
    queryFn: () => getMaintenancePlans(filters),
    staleTime: STALE_MEDIUM_MS,
  });
}

/** The first page of the journal, for the lists that show a few rows. */
export function useMaintenanceRecords(
  filters: RecordFilters = {},
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: maintenanceKeys.records(filters),
    queryFn: () => getMaintenanceRecords(filters),
    staleTime: STALE_MEDIUM_MS,
    ...options,
  });
}

/** One journal row, for its page and a panel link off the loaded page. */
export function useMaintenanceRecord(id: string | undefined) {
  return useQuery({
    queryKey: maintenanceKeys.record(id ?? ''),
    queryFn: () => getMaintenanceRecord(id as string),
    enabled: Boolean(id),
    staleTime: STALE_MEDIUM_MS,
  });
}

/** What the fleet spent in a period, per vehicle and currency. */
export function useMaintenanceCosts(query: CostsQuery, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: maintenanceKeys.costs(query),
    queryFn: () => getMaintenanceCosts(query),
    staleTime: STALE_MEDIUM_MS,
    ...options,
  });
}

/** Reusable plan shapes, alphabetically. */
export function useMaintenanceTemplates(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: maintenanceKeys.templates(),
    queryFn: () => getMaintenanceTemplates(),
    staleTime: STALE_MEDIUM_MS,
    ...options,
  });
}
