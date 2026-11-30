import { useTranslation } from 'react-i18next';
import { MaintenanceBlock } from '@/components/vehicle/overview/MaintenanceBlock';
import { useVehicle } from '@/hooks';

interface MaintenanceWidgetProps {
  vehicleId: string;
}

/** What is due, worst first. The block is the vehicle page's own. */
export function MaintenanceWidget({ vehicleId }: MaintenanceWidgetProps) {
  const { t } = useTranslation();
  const { data: vehicle } = useVehicle(vehicleId);

  if (!vehicle) {
    return <p className="text-sm text-muted-foreground">{t('common.loading')}</p>;
  }

  return (
    <MaintenanceBlock
      vehicle={{
        id: vehicle.id,
        insuranceExpiry: vehicle.insuranceExpiry ?? null,
        inspectionExpiry: vehicle.inspectionExpiry ?? null,
      }}
    />
  );
}
