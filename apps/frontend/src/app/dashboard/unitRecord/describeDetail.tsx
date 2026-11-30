import { deriveVehicleStatus } from '@routly/shared/telemetry';
import type { TFunction } from 'i18next';
import { Truck } from 'lucide-react';
import type { RecordDescriptor } from '@/components/records';
import { RecordNotes, RecordTimeline } from '@/components/records/detail';
import type { useVehicle } from '@/hooks';
import { formatSpeed } from '@/lib/formatters';
import { formatNumber } from '@/lib/locale';
import { StatusBadge } from '../components/StatusBadge';
import { coords, dateTime, driverField } from './fields';

/**
 * The detail endpoint's answer in the same shape, for a `?record=` the current
 * page does not hold. The place name is the one thing the response does not
 * carry, and its field reads as a dash rather than as a different answer.
 */
export function describeDetail(
  t: TFunction,
  detail: NonNullable<ReturnType<typeof useVehicle>['data']>,
  listKey: string
): RecordDescriptor {
  const position = detail.lastPosition ?? null;
  const derived = deriveVehicleStatus(
    position
      ? {
          lat: position.lat,
          lon: position.lon,
          speed: position.speed,
          ignition: position.ignition,
          timestamp: position.timestamp,
        }
      : null,
    { assetClass: detail.assetClass ?? undefined }
  );
  // The table calls it "stopped"; the derivation calls the same thing parked.
  const status = derived === 'parked' ? 'stopped' : derived;
  const driverName = detail.driver?.name ?? undefined;
  const driverId = detail.driver?.id ?? undefined;
  return {
    icon: <Truck className="size-5" />,
    title: detail.name,
    subtitle: detail.plateNumber ?? undefined,
    badge: <StatusBadge status={status} assetClass={detail.assetClass ?? undefined} />,
    record: { type: 'vehicle', id: detail.id, list: listKey },
    tabs: [
      {
        id: 'timeline',
        label: t('records.timelineTitle'),
        render: () => <RecordTimeline type="vehicle" id={detail.id} />,
      },
      {
        id: 'notes',
        label: t('records.notesTitle'),
        render: () => <RecordNotes type="vehicle" id={detail.id} />,
      },
    ],
    sections: [
      {
        title: t('records.sections.general'),
        defaultOpen: true,
        fields: [
          { label: t('common.vehicle'), value: detail.name },
          { label: t('vehicles.plateNumber'), value: detail.plateNumber },
          { label: t('common.status'), value: t(`status.${status}`) },
          { label: t('common.driver'), value: driverField(driverName, driverId) },
        ],
      },
      {
        title: t('records.sections.live'),
        defaultOpen: true,
        fields: [
          {
            label: t('fleet.coordinates'),
            value: position ? coords(position.lat, position.lon) : undefined,
          },
          { label: t('fleet.lastSeen'), value: dateTime(position?.timestamp) },
          {
            label: t('fleet.sensors.speed'),
            value: typeof position?.speed === 'number' ? formatSpeed(position.speed) : undefined,
          },
        ],
      },
      {
        title: t('records.sections.today'),
        fields: [
          { label: t('eco.trips'), value: formatNumber(detail.todayStats?.trips ?? 0) },
          {
            label: t('common.distance'),
            value: `${formatNumber(detail.todayStats?.distance ?? 0)} ${t('format.units.km')}`,
          },
        ],
      },
      {
        title: t('records.sections.system'),
        fields: [
          { label: t('vehicles.imei'), value: detail.ident ?? undefined },
          {
            label: t('vehicles.brandModel'),
            value: [detail.brand, detail.model].filter(Boolean).join(' ') || undefined,
          },
        ],
      },
    ],
  };
}
