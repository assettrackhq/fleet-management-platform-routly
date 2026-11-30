import { Link } from '@tanstack/react-router';
import type { TFunction } from 'i18next';
import { type RecordColumn, type RecordGroup, RelatedChip, recordHref } from '@/components/records';
import { sensorStatColumns, sensorStatGroup } from '@/components/records/detail';
import type { TripResponse } from '@/lib/api';
import { DATETIME_SECONDS, formatDateTime, TIME_SECONDS } from '@/lib/locale';
import type { TripColumnDeps } from '../types';
import { SelectCell, SelectHeader } from './tripCells';
import { tripFigureColumns, tripRecordColumns } from './tripColumnBands';

/** True when the trips start or end on more than one local calendar day. */
export function tripsSpanDays(trips: Pick<TripResponse, 'startTime' | 'endTime'>[]): boolean {
  const days = new Set<string>();
  for (const trip of trips) {
    days.add(new Date(trip.startTime).toDateString());
    days.add(new Date(trip.endTime).toDateString());
    if (days.size > 1) return true;
  }
  return false;
}

/** The trip page's clock; its date only where the list leaves one day. */
function dateCell(value: string, withDate: boolean) {
  const format = withDate ? DATETIME_SECONDS : TIME_SECONDS;
  return (
    <span className="whitespace-nowrap tabular-nums">
      {formatDateTime(new Date(value), format)}
    </span>
  );
}

/** Bands follow the reading order: when, whose, where, how much, what kind. */
export function tripColumnGroups(t: TFunction): RecordGroup[] {
  return [
    { id: 'when', label: t('trips.groups.when') },
    { id: 'unit', label: t('trips.groups.unit') },
    { id: 'route', label: t('trips.groups.route') },
    { id: 'figures', label: t('trips.groups.figures') },
    { id: 'record', label: t('trips.groups.record') },
    sensorStatGroup(t),
  ];
}

export function buildTripColumns(t: TFunction, deps: TripColumnDeps): RecordColumn<TripResponse>[] {
  const {
    listKey,
    onTypeChange,
    selectedIds,
    onToggleSelect,
    onToggleSelectPage,
    pageIds,
    withDate,
  } = deps;
  const pageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const pagePartial = !pageSelected && pageIds.some((id) => selectedIds.has(id));

  const select: RecordColumn<TripResponse> = {
    key: 'select',
    header: (
      <SelectHeader
        checked={pageSelected}
        partial={pagePartial}
        onChange={onToggleSelectPage}
        label={t('trips.selectPage')}
      />
    ),
    align: 'left',
    render: (row) => (
      <SelectCell
        checked={selectedIds.has(row.id)}
        onChange={() => onToggleSelect(row.id)}
        label={t('trips.selectTrip', { vehicle: row.vehicle.name })}
      />
    ),
  };

  return [
    select,
    {
      key: 'startTime',
      mobile: 'primary',
      header: t('trips.start'),
      group: 'when',
      align: 'left',
      sortable: true,
      render: (row) => dateCell(row.startTime, withDate),
      href: (row) => recordHref('trip', row.id, { list: listKey }),
    },
    {
      key: 'endTime',
      mobile: 'primary',
      header: t('trips.end'),
      group: 'when',
      align: 'left',
      sortable: true,
      render: (row) => dateCell(row.endTime, withDate),
    },
    {
      key: 'vehicle',
      mobile: 'title',
      header: t('common.vehicle'),
      group: 'unit',
      align: 'left',
      render: (row) => <RelatedChip type="vehicle" id={row.vehicleId} label={row.vehicle.name} />,
    },
    {
      key: 'driver',
      mobile: 'meta',
      header: t('common.driver'),
      group: 'unit',
      align: 'left',
      render: (row) =>
        row.driver ? (
          <Link
            to="/dashboard/drivers/$id"
            params={{ id: row.driver.id }}
            onClick={(event) => event.stopPropagation()}
            className="text-foreground hover:text-accent"
          >
            {row.driver.name}
          </Link>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'from',
      mobile: 'hidden',
      header: t('trips.fromAddress'),
      group: 'route',
      align: 'left',
      render: (row) => (
        <span className="block max-w-56 truncate" title={row.startAddress}>
          {row.startAddress || t('trips.unknownAddress')}
        </span>
      ),
    },
    {
      key: 'to',
      mobile: 'hidden',
      header: t('trips.toAddress'),
      group: 'route',
      align: 'left',
      render: (row) => (
        <span className="block max-w-56 truncate" title={row.endAddress}>
          {row.endAddress || t('trips.unknownAddress')}
        </span>
      ),
    },
    ...tripFigureColumns(t),
    ...tripRecordColumns(t, onTypeChange),
    ...sensorStatColumns<TripResponse>(t),
  ];
}
