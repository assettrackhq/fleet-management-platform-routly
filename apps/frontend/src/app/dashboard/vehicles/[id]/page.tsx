import { useParams } from '@tanstack/react-router';
import { Truck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EntityCard } from '@/components/ui';
import { useVehicle } from '@/hooks';
import { VehicleView } from './VehicleView';

/**
 * The vehicle page (apps/docs/docs/user-guide/vehicle-detail.md). This shell only waits for the
 * record; everything else lives in `VehicleView`, which can take it as given.
 */
export default function VehicleViewPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams({ strict: false });
  const { data: vehicle, isLoading, isFetching, error, refetch } = useVehicle(id);

  if (vehicle) {
    return <VehicleView vehicle={vehicle} isFetching={isFetching} />;
  }

  return (
    <EntityCard
      title={t('vehicles.vehicleNotFound')}
      icon={Truck}
      backTo="/dashboard"
      backLabel={t('vehicles.backToDashboard')}
      isLoading={isLoading}
      loadingLabel={t('vehicles.loadingOne')}
      error={error}
      errorTitle={t('vehicles.loadFailed')}
      onRetry={() => refetch()}
      retryLabel={t('vehicles.tryAgain')}
      isMissing={!isLoading && !error}
      missingLabel={t('vehicles.vehicleNotFound')}
      fallbackTo="/dashboard"
      fallbackLabel={t('vehicles.backToDashboard')}
    >
      {null}
    </EntityCard>
  );
}
