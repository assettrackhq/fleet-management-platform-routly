import type { TFunction } from 'i18next';
import { type RecordColumn, RelatedChip, recordHref } from '@/components/records';
import { Badge } from '@/components/ui';
import type { FuelEventRow } from '@/lib/api';
import { formatDateTime, formatTime } from '@/lib/locale';
import { fuelLevelChange, fuelPlace, fuelVolume, isSuddenDrain } from './fuelEventFields';

/** The fuel events table's id in the column preferences. */
export const FUEL_EVENTS_TABLE_ID = 'fuel-events';

const dash = <span className="text-muted-foreground">—</span>;

/**
 * Fills and drains as record rows. The time opens the event's own page (and
 * is the row's link); a row click opens it in the panel beside the table.
 */
export function buildFuelEventColumns(
  t: TFunction,
  typeLabel: (type: string) => string
): RecordColumn<FuelEventRow>[] {
  return [
    {
      key: 'timestamp',
      mobile: 'primary',
      header: t('common.time'),
      sortable: true,
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatDateTime(new Date(row.timestamp))} {formatTime(new Date(row.timestamp))}
        </span>
      ),
      href: (row) => recordHref('event', row.id),
    },
    {
      key: 'vehicle',
      mobile: 'title',
      header: t('common.vehicle'),
      sortable: true,
      render: (row) => <RelatedChip type="vehicle" id={row.vehicleId} label={row.vehicleName} />,
    },
    {
      key: 'driver',
      mobile: 'meta',
      header: t('common.driver'),
      sortable: true,
      render: (row) => row.driverName ?? dash,
    },
    {
      key: 'type',
      mobile: 'status',
      header: t('common.type'),
      sortable: true,
      render: (row) => (
        <span className="inline-flex items-center gap-2 whitespace-nowrap">
          <span className={row.type === 'FUEL_DRAIN' ? 'text-error' : 'text-foreground'}>
            {typeLabel(row.type)}
          </span>
          {isSuddenDrain(row) && <Badge variant="destructive">{t('fuel.sudden')}</Badge>}
        </span>
      ),
    },
    {
      key: 'volume',
      mobile: 'primary',
      header: t('recordTables.fuel.volume'),
      align: 'right',
      sortable: true,
      render: (row) => <span className="tabular-nums">{fuelVolume(t, row) ?? dash}</span>,
    },
    {
      key: 'level',
      mobile: 'primary',
      header: t('recordTables.fuel.level'),
      align: 'right',
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums text-muted-foreground">
          {fuelLevelChange(t, row) ?? dash}
        </span>
      ),
    },
    {
      key: 'location',
      mobile: 'hidden',
      header: t('recordTables.fuel.location'),
      align: 'right',
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums text-muted-foreground">
          {fuelPlace(row) ?? dash}
        </span>
      ),
    },
  ];
}
