import { useTranslation } from 'react-i18next';
import { PassportBlock } from '@/components/vehicle/overview/PassportBlock';
import { useVehicle } from '@/hooks';

interface RegistryWidgetProps {
  vehicleId: string;
}

/** Plate, VIN, model, documents with expiry — the vehicle page's passport. */
export function RegistryWidget({ vehicleId }: RegistryWidgetProps) {
  const { t } = useTranslation();
  const { data: vehicle } = useVehicle(vehicleId);

  if (!vehicle) {
    return <p className="text-sm text-muted-foreground">{t('common.loading')}</p>;
  }

  return <PassportBlock vehicle={vehicle} />;
}
