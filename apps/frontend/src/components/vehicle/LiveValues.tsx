import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNow } from '@/hooks/useNow';
import type { LiveVehicle, SensorChannel } from '@/lib/api';
import { useEventTypeLabel } from '@/lib/eventLabel';
import { formatSpeed, formatTimeAgo } from '@/lib/formatters';
import { formatDateTime, formatNumber, TIME_SECONDS } from '@/lib/locale';
import { formatSensorValue, sensorLabel } from '@/lib/sensorLabels';

interface LiveValuesProps {
  live?: LiveVehicle;
  channels: SensorChannel[];
  towed: boolean;
}

/** Spelled out below; left out of the generic run so nothing reads twice. */
const DETAILED = new Set(['speed', 'fuelLevel', 'ignition']);

const COMPASS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const;

function compass(course: number | null | undefined, t: TFunction): string | null {
  if (typeof course !== 'number' || !Number.isFinite(course)) return null;
  const point = COMPASS[Math.round((((course % 360) + 360) % 360) / 45) % 8];
  return t(`vehiclePage.compass.${point}`);
}

/**
 * What the tracker says right now, as a list rather than a row of tiles — the
 * same readings the old five-tile band carried in a fifth of the height.
 *
 * A towed asset has no ignition and, without a tank sensor, no fuel line: a
 * trailer reading "Fuel —" says it is missing a sensor it never had.
 */
export function LiveValues({ live, channels, towed }: LiveValuesProps) {
  const { t } = useTranslation();
  const eventLabel = useEventTypeLabel();
  const now = new Date(useNow(15_000));
  const sensors = live?.sensors ?? {};
  const rows: { key: string; label: string; value: ReactNode }[] = [];

  const speed = typeof sensors.speed === 'number' ? sensors.speed : null;
  const heading = compass(live?.position?.course, t);
  rows.push({
    key: 'speed',
    label: t('vehicles.speed'),
    value:
      speed === null
        ? '—'
        : [formatSpeed(speed), speed > 0 ? heading : null].filter(Boolean).join(' · '),
  });

  const fuel = typeof sensors.fuelLevel === 'number' ? sensors.fuelLevel : null;
  if (!towed || fuel !== null) {
    const tank = live?.fuelTankVolume;
    const percent = fuel !== null && tank ? Math.round((fuel / tank) * 100) : null;
    rows.push({
      key: 'fuel',
      label: t('vehicles.fuel'),
      value:
        fuel === null
          ? t('vehicles.noFuelSensor')
          : `${formatNumber(fuel, { maximumFractionDigits: 0 })} ${t('format.units.l')}${percent !== null ? ` (${percent}%)` : ''}`,
    });
  }

  if (!towed && typeof sensors.ignition === 'boolean') {
    rows.push({
      key: 'ignition',
      label: sensorLabel(t, 'ignition'),
      value: sensors.ignition ? t('common.on') : t('common.off'),
    });
  }

  for (const channel of channels) {
    if (DETAILED.has(channel.key)) continue;
    rows.push({
      key: channel.key,
      label: sensorLabel(t, channel.key),
      value: formatSensorValue(t, sensors[channel.key], channel),
    });
  }

  if (live?.lastSeen) {
    rows.push({
      key: 'lastSeen',
      label: t('vehicles.lastReport'),
      value: formatDateTime(new Date(live.lastSeen), TIME_SECONDS),
    });
  }
  if (live?.lastEvent) {
    rows.push({
      key: 'lastEvent',
      label: t('vehicles.lastEvent'),
      value: `${eventLabel(live.lastEvent.type)} · ${formatTimeAgo(live.lastEvent.timestamp, now) ?? ''}`,
    });
  }

  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
      {rows.map((row) => (
        <div key={row.key} className="contents">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className="truncate text-right text-foreground tabular-nums">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
