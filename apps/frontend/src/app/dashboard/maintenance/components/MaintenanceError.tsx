import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/app/dashboard/components/DashboardStates';

/** A maintenance view whose data did not arrive — never zeros or "nothing due". */
export function MaintenanceError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <ErrorState
      title={t('maintenance.loadFailed')}
      message={t('maintenance.loadFailedHint')}
      onRetry={onRetry}
    />
  );
}
