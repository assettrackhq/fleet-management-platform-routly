import { useTranslation } from 'react-i18next';
import { DeleteConfirmModal } from '@/components/ui';
import type { useMaintenancePage } from '../hooks';
import { BulkPlanModal } from './BulkPlanModal';
import { PlanModal } from './PlanModal';
import { RecordDraftPanel } from './RecordDraftPanel';

/**
 * The plan forms, the new journal row and the delete confirmation, wherever
 * plans are listed: the maintenance screen and a vehicle's "Maintenance" tab. A
 * journal row — new or completing a plan — opens in the record panel's frame.
 */
export function MaintenanceModals({ page }: { page: ReturnType<typeof useMaintenancePage> }) {
  const { t } = useTranslation();
  return (
    <>
      <PlanModal
        isOpen={page.isFormOpen}
        isLoading={page.isSaving}
        plan={page.editing}
        defaultVehicleId={page.vehicleId}
        onClose={page.closeForm}
        onSubmit={page.submit}
      />

      {/* Mounted only while open, so every opening starts from a blank form. */}
      {page.bulkOpen && (
        <BulkPlanModal
          isOpen
          isLoading={page.isBulkSaving}
          result={page.bulkResult}
          onClose={() => page.setBulkOpen(false)}
          onSubmit={page.saveBulk}
        />
      )}

      {/* Keyed by the plan, so completing another one starts from its own readings. */}
      {page.draft && (
        <RecordDraftPanel
          key={page.draft.planId ?? 'new'}
          preset={page.draft}
          plans={page.allPlans}
          isSaving={page.isSavingRecord}
          onClose={page.closeDraft}
          onSubmit={page.saveRecord}
        />
      )}

      <DeleteConfirmModal
        isOpen={!!page.deleting}
        onClose={() => page.cancelDelete()}
        onConfirm={page.remove}
        title={t('maintenance.deleteTitle')}
        message={t('maintenance.deleteMessage', { name: page.deleting?.name ?? '' })}
        isLoading={page.isDeleting}
      />
    </>
  );
}
