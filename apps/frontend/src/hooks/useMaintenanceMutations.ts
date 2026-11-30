import { useMutation } from '@tanstack/react-query';
import {
  type BulkPlanInput,
  bulkDeleteMaintenanceRecords,
  createBulkMaintenancePlans,
  createMaintenancePlan,
  createMaintenanceRecord,
  deleteMaintenancePlan,
  deleteRecordAttachment,
  exportMaintenanceRecords,
  type PlanInput,
  type RecordExportFormat,
  type RecordFilters,
  type RecordInput,
  type RecordPatch,
  updateMaintenancePlan,
  updateMaintenanceRecord,
  uploadRecordAttachments,
} from '@/lib/api';
import { useInvalidateMaintenance } from './useMaintenanceKeys';

export function useCreateMaintenancePlan() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: (input: PlanInput) => createMaintenancePlan(input),
    onSuccess: invalidate,
  });
}

export function useCreateBulkMaintenancePlans() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: (input: BulkPlanInput) => createBulkMaintenancePlans(input),
    onSuccess: invalidate,
  });
}

export function useUpdateMaintenancePlan() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<PlanInput> }) =>
      updateMaintenancePlan(id, input),
    onSuccess: invalidate,
  });
}

export function useDeleteMaintenancePlan() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: (id: string) => deleteMaintenancePlan(id),
    onSuccess: invalidate,
  });
}

export function useCreateMaintenanceRecord() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: (input: RecordInput) => createMaintenanceRecord(input),
    onSuccess: invalidate,
  });
}

export function useUpdateMaintenanceRecord() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: RecordPatch }) =>
      updateMaintenanceRecord(id, input),
    onSuccess: invalidate,
  });
}

export function useBulkDeleteMaintenanceRecords() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: (ids: string[]) => bulkDeleteMaintenanceRecords(ids),
    onSuccess: invalidate,
  });
}

/** The journal as a file, with the current filters. */
export function useExportMaintenanceRecords() {
  return useMutation({
    mutationFn: (
      filters: Omit<RecordFilters, 'limit' | 'offset'> & {
        format: RecordExportFormat;
        attachments?: boolean;
      }
    ) => exportMaintenanceRecords(filters),
  });
}

export function useUploadRecordAttachments() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: ({ recordId, files }: { recordId: string; files: File[] }) =>
      uploadRecordAttachments(recordId, files),
    onSuccess: invalidate,
  });
}

export function useDeleteRecordAttachment() {
  const invalidate = useInvalidateMaintenance();
  return useMutation({
    mutationFn: ({ recordId, attachmentId }: { recordId: string; attachmentId: string }) =>
      deleteRecordAttachment(recordId, attachmentId),
    onSuccess: invalidate,
  });
}
