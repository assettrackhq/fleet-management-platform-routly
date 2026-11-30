import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useMaintenancePage } from '@/app/dashboard/maintenance/hooks';
import { describeMaintenanceRecord } from '@/components/maintenance/describeMaintenanceRecord';
import { RecordPage } from '@/components/records';
import { RecordQueryState } from '@/components/records/detail';
import { useMaintenanceRecord } from '@/hooks';

const ROUTE = '/_authenticated/dashboard/maintenance/records/$id';

/**
 * One journal row on the record layout: its fields, corrected in place, on
 * the left; History and Notes on the right. The breadcrumb leads back to the
 * journal it was opened from.
 */
export default function MaintenanceRecordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams({ from: ROUTE });
  const { tab } = useSearch({ from: ROUTE });
  const { data: record, isLoading, error } = useMaintenanceRecord(id);
  // The vehicle's plans name the row's plan and fill the form's plan picker.
  const page = useMaintenancePage(record?.vehicleId);

  if (!record) return <RecordQueryState isLoading={isLoading} error={error} />;

  const descriptor = describeMaintenanceRecord(t, record, {
    canEdit: page.canEdit,
    plans: page.allPlans,
    isSaving: page.isUpdatingRecord,
    onSave: page.updateRecord,
  });

  return (
    <RecordPage
      descriptor={descriptor}
      parent={{ label: t('maintenance.journal'), to: '/dashboard/maintenance' }}
      reference={`#${record.id.slice(-6)}`}
      breadcrumbLabel={t('records.breadcrumb')}
      tab={tab}
      onTabChange={(next) =>
        void navigate({
          to: '/dashboard/maintenance/records/$id',
          params: { id },
          search: (previous) => ({ ...previous, tab: next }),
          replace: true,
        })
      }
    />
  );
}
