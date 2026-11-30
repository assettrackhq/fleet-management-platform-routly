import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui';
import { useVehicleSeries } from '@/hooks';
import { toDateInputValue } from '@/lib/dates';
import { formatSensorValue, sensorLabel } from '@/lib/sensorLabels';
import { Sparkline } from './Sparkline';
import type { CategoryProps } from './types';

/** The series endpoint charts at most this many keys at once. */
const MAX_KEYS = 8;
const RECENT_MS = 6 * 60 * 60 * 1000;

/**
 * Every numeric reading the unit reports, its value now beside its shape:
 * the last six hours today, the whole day for a day gone by. Readings that
 * are not numbers (a door, an ignition) have no line and show their value.
 */
export function SensorsCategory({ vehicleId, window, day, live, channels, towed }: CategoryProps) {
  const { t } = useTranslation();
  const isToday = day === toDateInputValue(new Date());
  const span = useMemo(
    () =>
      isToday
        ? { from: new Date(Date.now() - RECENT_MS).toISOString(), to: new Date().toISOString() }
        : window,
    [isToday, window]
  );
  // A towed asset's fuel line is a sensor it never had, unless it reports one.
  const shown = channels.filter(
    (channel) => !(towed && channel.key === 'fuelLevel' && live?.sensors?.fuelLevel == null)
  );
  const charted = shown.filter((channel) => channel.kind === 'number').slice(0, MAX_KEYS);
  const series = useVehicleSeries(
    vehicleId,
    { keys: charted.map((channel) => channel.key).join(','), ...span },
    { enabled: charted.length > 0 }
  );
  const lines = new Map((series.data?.series ?? []).map((line) => [line.key, line.points]));

  if (shown.length === 0) {
    return <p className="p-3 text-sm text-muted-foreground">{t('fleet.unitPanel.empty')}</p>;
  }

  return (
    <div className="p-3">
      <Card className="gap-0 py-0">
        <ul className="divide-y divide-border">
          {shown.map((channel) => {
            const points = lines.get(channel.key) ?? [];
            const value = isToday
              ? formatSensorValue(t, live?.sensors?.[channel.key], channel)
              : null;
            return (
              <li key={channel.key} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate text-muted-foreground">
                  {sensorLabel(t, channel.key)}
                </span>
                <Sparkline
                  values={points.map((point) => point.avg ?? null)}
                  className="h-7 w-28 shrink-0 text-accent"
                />
                {value !== null && (
                  <span className="w-24 shrink-0 truncate text-right text-foreground tabular-nums">
                    {value}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
