import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { maintenanceApi } from '@/api';
import type {
  CompleteMaintenancePlan,
  LogMaintenanceRecord,
  MaintenanceCostsParams,
  MaintenanceRecordsParams,
  UpdateMaintenanceRecord,
  VehiclePlansParams,
} from '@/types';

const maintenanceKeys = {
  all: ['maintenance'] as const,
  summary: (attentionLimit?: number, recentLimit?: number) =>
    [...maintenanceKeys.all, 'summary', { attentionLimit, recentLimit }] as const,
  plans: (params?: VehiclePlansParams) => [...maintenanceKeys.all, 'plans', params] as const,
  records: (params?: MaintenanceRecordsParams) =>
    [...maintenanceKeys.all, 'records', params] as const,
  costs: (params: MaintenanceCostsParams) => [...maintenanceKeys.all, 'costs', params] as const,
  accumulators: (vehicleId: string) => [...maintenanceKeys.all, 'accumulators', vehicleId] as const,
};

const MAINTENANCE_STALE_TIME = 60 * 1000;

export function useMaintenanceSummary(
  params?: { attentionLimit?: number; recentLimit?: number },
  enabled = true
) {
  return useQuery({
    queryKey: maintenanceKeys.summary(params?.attentionLimit, params?.recentLimit),
    queryFn: () => maintenanceApi.getSummary(params),
    staleTime: MAINTENANCE_STALE_TIME,
    enabled,
  });
}

export function useVehiclePlans(params?: VehiclePlansParams, enabled = true) {
  return useQuery({
    queryKey: maintenanceKeys.plans(params),
    queryFn: () => maintenanceApi.getPlans(params),
    staleTime: MAINTENANCE_STALE_TIME,
    enabled,
  });
}

export function useMaintenanceRecords(params?: MaintenanceRecordsParams, enabled = true) {
  return useQuery({
    queryKey: maintenanceKeys.records(params),
    queryFn: () => maintenanceApi.getRecords(params),
    staleTime: MAINTENANCE_STALE_TIME,
    enabled,
  });
}

/** Spend per vehicle over a window, for the compact cost card. */
export function useMaintenanceCosts(params: MaintenanceCostsParams, enabled = true) {
  return useQuery({
    queryKey: maintenanceKeys.costs(params),
    queryFn: () => maintenanceApi.getCosts(params),
    staleTime: MAINTENANCE_STALE_TIME,
    enabled,
  });
}

/** The current counters, for prefilling the log-work form. */
export function useVehicleAccumulators(vehicleId: string, enabled = true) {
  return useQuery({
    queryKey: maintenanceKeys.accumulators(vehicleId),
    queryFn: () => maintenanceApi.getAccumulators(vehicleId),
    staleTime: MAINTENANCE_STALE_TIME,
    enabled: !!vehicleId && enabled,
  });
}

function useInvalidateMaintenance() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: maintenanceKeys.all });
}

/**
 * Logging work moves every plan's standing, so one invalidation covers all of
 * it — the summary counters, the vehicle's plans, and the journal rows.
 */
export function useLogRecord() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: (body: LogMaintenanceRecord) => maintenanceApi.logRecord(body),
    onSuccess: () => invalidate(),
  });
}

export function useCompletePlan() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: CompleteMaintenancePlan }) =>
      maintenanceApi.completePlan(id, body),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateRecord() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateMaintenanceRecord }) =>
      maintenanceApi.updateRecord(id, body),
    onSuccess: () => invalidate(),
  });
}

export function useDeleteRecord() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: (id: string) => maintenanceApi.deleteRecord(id),
    onSuccess: () => invalidate(),
  });
}

export function useUploadAttachment() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: ({
      recordId,
      file,
    }: {
      recordId: string;
      file: { uri: string; name: string; mimeType: string };
    }) => maintenanceApi.uploadAttachment(recordId, file),
    onSuccess: () => invalidate(),
  });
}
