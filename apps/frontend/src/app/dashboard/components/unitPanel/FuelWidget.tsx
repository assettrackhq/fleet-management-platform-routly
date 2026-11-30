import { useTranslation } from 'react-i18next';
import type { LiveVehicle } from '@/lib/api';
import { formatNumber } from '@/lib/locale';

interface FuelWidgetProps {
  live: LiveVehicle | undefined;
}

/** Tank right now. Shown only where a tank sensor actually reports. */
export function FuelWidget({ live }: FuelWidgetProps) {
  const { t } = useTranslation();
  const level = live?.sensors?.fuelLevel;
  const tank = live?.fuelTankVolume;

  if (typeof level !== 'number') {
    return <p className="text-sm text-muted-foreground">{t('fleet.unitPanel.empty')}</p>;
  }

  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
      <div>
        <dt className="text-2xs text-muted-foreground">{t('fleet.sensors.fuelLevel')}</dt>
        <dd className="text-sm font-medium text-foreground tabular-nums">
          {formatNumber(level, { maximumFractionDigits: 1 })} {t('format.units.l')}
        </dd>
      </div>
      {typeof tank === 'number' && (
        <div>
          <dt className="text-2xs text-muted-foreground">{t('vehicles.tankVolume')}</dt>
          <dd className="text-sm text-foreground tabular-nums">
            {formatNumber(tank)} {t('format.units.l')}
          </dd>
        </div>
      )}
    </dl>
  );
}
