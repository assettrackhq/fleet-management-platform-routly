import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { RecordPreset } from '@/components/maintenance/recordForm';
import type { RecordForm } from '@/components/maintenance/schemas';
import {
  useCreateBulkMaintenancePlans,
  useCreateMaintenancePlan,
  useCreateMaintenanceRecord,
  useCrudPage,
  useDeleteMaintenancePlan,
  useMaintenancePlans,
  useMaintenanceSummary,
  useUpdateMaintenancePlan,
  useUpdateMaintenanceRecord,
} from '@/hooks';
import { useRole } from '@/hooks/useRole';
import type {
  BulkPlanInput,
  BulkPlanResult,
  MaintenancePlanView,
  MaintenanceRecordView,
  MaintenanceStatus,
  PlanInput,
} from '@/lib/api';
import { blankDraft, toRecordPayload } from './recordPayload';

export type StatusFilter = 'ALL' | MaintenanceStatus;

/** Completing a plan is a new journal row with the plan's name and readings filled in. */
function completionOf(plan: MaintenancePlanView): RecordPreset {
  return {
    vehicleId: plan.vehicleId,
    planId: plan.id,
    name: plan.name,
    odometerKm: plan.odometerKm,
    engineHours: plan.engineHours,
  };
}

/** The maintenance screen's state; `vehicleId` narrows it to one vehicle's plans and journal. */
export function useMaintenancePage(vehicleId?: string) {
  const { t } = useTranslation();
  const { isAtLeast } = useRole();
  const canEdit = isAtLeast('MANAGER');

  const [filter, setFilter] = useState<StatusFilter>('ALL');
  const statuses = useMemo(() => {
    if (filter === 'ALL' || filter === 'OK') return undefined;
    return [filter];
  }, [filter]);

  // Disabled plans stay listed, greyed, so they can be switched back on.
  const scope = vehicleId ? { vehicleId, includeDisabled: true } : { includeDisabled: true };
  // The overview tiles are the fleet's; one vehicle's tab has no use for them.
  const summaryQuery = useMaintenanceSummary({}, { enabled: !vehicleId });
  const plansQuery = useMaintenancePlans(statuses ? { ...scope, status: statuses } : scope);
  // Counters read the whole list, not the filtered table: filtering first and
  // then counting the filter is how ten overdue plans show a badge saying two.
  const allPlansQuery = useMaintenancePlans(scope);
  const createMutation = useCreateMaintenancePlan();
  const bulkMutation = useCreateBulkMaintenancePlans();
  const updateMutation = useUpdateMaintenancePlan();
  const deleteMutation = useDeleteMaintenancePlan();
  const createRecordMutation = useCreateMaintenanceRecord();
  const updateRecordMutation = useUpdateMaintenanceRecord();

  const crud = useCrudPage<MaintenancePlanView>();
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkResult, setBulkResult] = useState<BulkPlanResult | null>(null);
  const [draft, setDraft] = useState<RecordPreset | null>(null);

  const plans = useMemo(() => {
    // The OK filter is applied on the client: the backend answers the whole
    // fleet and the tab counts from it, so one query feeds both.
    // A standing filter is about plans that run; a disabled one has none.
    const rows = plansQuery.data ?? [];
    if (filter === 'ALL') return rows;
    return rows.filter((plan) => plan.isEnabled && (filter !== 'OK' || plan.status === 'OK'));
  }, [plansQuery.data, filter]);
  const allPlans = allPlansQuery.data ?? [];

  const save = (input: PlanInput) =>
    crud.save(
      (plan) =>
        plan
          ? updateMutation.mutateAsync({ id: plan.id, input })
          : createMutation.mutateAsync(input),
      { success: t('maintenance.saved'), failure: t('maintenance.saveFailed') }
    );

  const saveBulk = async (input: BulkPlanInput) => {
    try {
      const result = await bulkMutation.mutateAsync(input);
      setBulkResult(result);
      toast.success(
        t('maintenance.bulkSummary', {
          created: result.created.length,
          failed: result.failed.length,
        })
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('maintenance.saveFailed'));
    }
  };

  const saveRecord = async (form: RecordForm) => {
    try {
      await createRecordMutation.mutateAsync({
        vehicleId: form.vehicleId,
        planId: form.planId,
        name: form.name,
        ...toRecordPayload(form),
      });
      setDraft(null);
      toast.success(t('maintenance.recordSaved'));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('maintenance.recordSaveFailed'));
    }
  };

  /** A correction made in the record panel's Home; true once it is saved. */
  const updateRecord = async (record: MaintenanceRecordView, form: RecordForm) => {
    try {
      await updateRecordMutation.mutateAsync({
        id: record.id,
        input: { name: form.name, planId: form.planId, ...toRecordPayload(form) },
      });
      toast.success(t('maintenance.recordSaved'));
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('maintenance.recordSaveFailed'));
      return false;
    }
  };

  const remove = () =>
    crud.confirmDelete((plan) => deleteMutation.mutateAsync(plan.id), {
      success: t('maintenance.deleted'),
      failure: t('maintenance.deleteFailed'),
    });

  return {
    vehicleId,
    canEdit,
    filter,
    setFilter,
    plans,
    allPlans,
    summary: summaryQuery.data,
    isLoading: plansQuery.isLoading,
    isError: plansQuery.isError || allPlansQuery.isError,
    isLoadingSummary: summaryQuery.isLoading,
    isSummaryError: summaryQuery.isError,
    refetch: () => {
      void plansQuery.refetch();
      void allPlansQuery.refetch();
      if (!vehicleId) void summaryQuery.refetch();
    },

    ...crud,
    submit: save,
    isSaving: createMutation.isPending || updateMutation.isPending,

    setCompleting: (plan: MaintenancePlanView | null) => setDraft(plan ? completionOf(plan) : null),

    bulkOpen,
    setBulkOpen: (open: boolean) => {
      if (!open) setBulkResult(null);
      setBulkOpen(open);
    },
    bulkResult,
    saveBulk,
    isBulkSaving: bulkMutation.isPending,

    draft,
    newRecord: () => setDraft(blankDraft(vehicleId)),
    closeDraft: () => setDraft(null),
    saveRecord,
    isSavingRecord: createRecordMutation.isPending,
    updateRecord,
    isUpdatingRecord: updateRecordMutation.isPending,

    remove,
    isDeleting: deleteMutation.isPending,
  };
}
