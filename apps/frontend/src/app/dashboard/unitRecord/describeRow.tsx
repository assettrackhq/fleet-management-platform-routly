import type { TFunction } from 'i18next';
import { Truck } from 'lucide-react';
import type { RecordDescriptor } from '@/components/records';
import { RecordNotes, RecordTimeline } from '@/components/records/detail';
import { formatSpeed } from '@/lib/formatters';
import { formatNumber } from '@/lib/locale';
import type { FleetRow } from '../components/fleet-table';
import { StatusBadge } from '../components/StatusBadge';
import { coords, dateTime, driverField } from './fields';

/**
 * A row the units table already holds, as the panel's Home fields. It carries
 * the live snapshot the columns render, so the two agree by construction.
 */
export function describeRow(t: TFunction, row: FleetRow, listKey: string): RecordDescriptor {
  const live = row.live;
  const driverName = live?.driver?.name ?? row.driver ?? undefined;
  const driverId = live?.driver?.id ?? row.driverId ?? undefined;
  const lat = live?.position?.lat ?? row.lat ?? undefined;
  const lon = live?.position?.lon ?? row.lng ?? undefined;
  return {
    icon: <Truck className="size-5" />,
    title: row.name,
    subtitle: row.plateNumber ?? undefined,
    badge: <StatusBadge status={row.status} assetClass={row.assetClass} />,
    record: { type: 'vehicle', id: row.id, list: listKey },
    tabs: [
      {
        id: 'timeline',
        label: t('records.timelineTitle'),
        render: () => <RecordTimeline type="vehicle" id={row.id} />,
      },
      {
        id: 'notes',
        label: t('records.notesTitle'),
        render: () => <RecordNotes type="vehicle" id={row.id} />,
      },
    ],
    sections: [
      {
        title: t('records.sections.general'),
        defaultOpen: true,
        fields: [
          { label: t('common.vehicle'), value: row.name },
          { label: t('vehicles.plateNumber'), value: row.plateNumber },
          { label: t('common.status'), value: t(`status.${row.status}`) },
          { label: t('common.driver'), value: driverField(driverName, driverId) },
        ],
      },
      {
        title: t('records.sections.live'),
        defaultOpen: true,
        fields: [
          { label: t('fleet.location'), value: live?.place?.label },
          { label: t('fleet.coordinates'), value: coords(lat, lon) },
          { label: t('fleet.lastSeen'), value: dateTime(live?.lastSeen ?? row.lastSeen) },
          {
            label: t('fleet.sensors.speed'),
            value: typeof row.speed === 'number' ? formatSpeed(row.speed) : undefined,
          },
        ],
      },
      {
        title: t('records.sections.today'),
        fields: [
          { label: t('eco.trips'), value: formatNumber(row.trips ?? 0) },
          {
            label: t('common.distance'),
            value: `${formatNumber(row.distance ?? 0)} ${t('format.units.km')}`,
          },
        ],
      },
      {
        title: t('records.sections.system'),
        fields: [
          { label: t('vehicles.imei'), value: row.trackerImei },
          {
            label: t('vehicles.brandModel'),
            value: row.makeAndModel || undefined,
          },
        ],
      },
    ],
  };
}
