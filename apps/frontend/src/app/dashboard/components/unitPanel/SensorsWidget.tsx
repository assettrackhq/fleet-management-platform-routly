import { useTranslation } from 'react-i18next';
import { LiveValues } from '@/components/vehicle/LiveValues';
import type { LiveVehicle, SensorChannel } from '@/lib/api';

interface SensorsWidgetProps {
  live: LiveVehicle | undefined;
  channels: SensorChannel[];
  towed: boolean;
}

/**
 * The tracker's current readings, verbatim from the vehicle page's live
 * column. Speed and fuel live in their own widgets, so they are left out of
 * the generic run here rather than read twice.
 */
const DETAILED_ELSEWHERE = new Set(['speed', 'fuelLevel']);

export function SensorsWidget({ live, channels, towed }: SensorsWidgetProps) {
  const { t } = useTranslation();
  const rest = channels.filter((channel) => !DETAILED_ELSEWHERE.has(channel.key));

  if (!live || rest.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('fleet.unitPanel.empty')}</p>;
  }

  return <LiveValues live={live} channels={rest} towed={towed} />;
}
