import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui';
import { useNow } from '@/hooks/useNow';
import { useRole } from '@/hooks/useRole';
import type { LiveVehicle, SensorChannel, VehicleDetailSdkResponse } from '@/lib/api';
import { formatTimeAgo } from '@/lib/formatters';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';
import { CommandsPanel } from '../components/commands/CommandsPanel';
import { EditButton } from '../header/EditButton';

interface DeviceTabProps {
  vehicle: VehicleDetailSdkResponse;
  live?: LiveVehicle;
  channels: SensorChannel[];
}

/**
 * "Device": which tracker this is, when it last spoke, how its readings
 * are mapped, and the commands it can be sent, with what was sent before.
 */
export function DeviceTab({ vehicle, live, channels }: DeviceTabProps) {
  const { t } = useTranslation();
  const now = new Date(useNow());
  const { isAtLeast } = useRole();
  const lastSeen = live?.lastSeen ?? vehicle.lastPosition?.timestamp ?? null;
  const none = <span className="text-muted-foreground">—</span>;

  const rows: { label: string; value: ReactNode }[] = [
    { label: t('vehiclePage.device.type'), value: vehicle.device?.type || none },
    { label: t('vehiclePage.device.protocol'), value: vehicle.device?.protocol || none },
    { label: t('vehiclePage.device.ident'), value: vehicle.ident || none },
    { label: t('vehiclePage.device.provider'), value: vehicle.provider || none },
    { label: t('vehiclePage.device.deviceId'), value: vehicle.providerDeviceId || none },
    // Null below MANAGER: a SIM number is not every viewer's to read.
    ...(vehicle.device?.phone
      ? [{ label: t('vehiclePage.device.phone'), value: vehicle.device.phone }]
      : []),
    {
      label: t('vehiclePage.device.lastMessage'),
      value: lastSeen
        ? `${formatDateTime(new Date(lastSeen), DATETIME_SECONDS)} · ${formatTimeAgo(lastSeen, now)}`
        : t('vehiclePage.neverReported'),
    },
    {
      label: t('vehiclePage.device.channels'),
      value: t('vehiclePage.device.channelCount', { count: channels.length }),
    },
  ];

  return (
    <div className="space-y-3">
      <Card className="gap-3 p-4">
        <div className="flex min-h-11 items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">{t('vehiclePage.device.title')}</h2>
          {isAtLeast('MANAGER') ? <EditButton vehicle={vehicle} /> : null}
        </div>
        <dl className="grid grid-cols-1 gap-x-8 gap-y-1.5 text-sm md:grid-cols-2">
          {rows.map(({ label, value }) => (
            <div key={label} className="flex min-w-0 items-baseline justify-between gap-3">
              <dt className="shrink-0 text-muted-foreground">{label}</dt>
              <dd className="min-w-0 truncate text-right font-mono text-xs text-foreground">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </Card>
      <CommandsPanel vehicleId={vehicle.id} provider={vehicle.provider ?? null} />
    </div>
  );
}
