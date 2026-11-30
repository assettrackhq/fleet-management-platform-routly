import type { TFunction } from 'i18next';
import type { RecordColumn } from '@/components/records';
import { ScoreBadge } from '@/components/scoring/ScoreBadge';
import type { TripResponse, TripType } from '@/lib/api';
import { formatDistance, formatDuration, formatSpeed } from '@/lib/formatters';
import { formatNumber } from '@/lib/locale';
import { TypeCell } from './tripCells';

/** How much: the figures a row is read for, and the score derived from them. */
export function tripFigureColumns(t: TFunction): RecordColumn<TripResponse>[] {
  return [
    {
      key: 'distance',
      mobile: 'primary',
      header: t('common.distance'),
      group: 'figures',
      align: 'right',
      sortable: true,
      render: (row) => <span className="tabular-nums">{formatDistance(row.distance)}</span>,
    },
    {
      key: 'duration',
      mobile: 'primary',
      header: t('common.duration'),
      group: 'figures',
      align: 'right',
      sortable: true,
      render: (row) => <span className="tabular-nums">{formatDuration(row.duration)}</span>,
    },
    {
      key: 'maxSpeed',
      mobile: 'hidden',
      header: t('common.maxSpeed'),
      group: 'figures',
      align: 'right',
      sortable: true,
      render: (row) => <span className="tabular-nums">{formatSpeed(row.maxSpeed)}</span>,
    },
    {
      key: 'avgSpeed',
      mobile: 'hidden',
      header: t('common.avgSpeed'),
      group: 'figures',
      align: 'right',
      render: (row) => <span className="tabular-nums">{formatSpeed(row.avgSpeed)}</span>,
    },
    {
      key: 'fuelUsed',
      mobile: 'hidden',
      header: t('trips.fuelUsed'),
      group: 'figures',
      align: 'right',
      // Only vehicles with a fuel sensor have a figure; the rest read "—".
      defaultVisible: false,
      render: (row) =>
        row.fuelUsed == null ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <span className="tabular-nums">
            {formatNumber(row.fuelUsed, { maximumFractionDigits: 1 })} {t('format.units.l')}
          </span>
        ),
    },
    {
      key: 'score',
      mobile: 'status',
      header: t('driving.tripScore'),
      group: 'figures',
      align: 'right',
      // Computed per page, so it cannot sort on the server; off by default.
      defaultVisible: false,
      render: (row) =>
        row.drivingScore ? (
          <ScoreBadge level={row.drivingScore.level} score={row.drivingScore.score} />
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
  ];
}

/** What kind: what an operator sets or annotates on a trip after the fact. */
export function tripRecordColumns(
  t: TFunction,
  onTypeChange: (tripId: string, type: TripType) => void
): RecordColumn<TripResponse>[] {
  return [
    {
      key: 'tripType',
      mobile: 'hidden',
      header: t('trips.tripType'),
      group: 'record',
      align: 'left',
      render: (row) => (
        <TypeCell value={row.tripType} onChange={(type) => onTypeChange(row.id, type)} />
      ),
    },
    {
      key: 'tripCategory',
      mobile: 'hidden',
      header: t('common.category'),
      group: 'record',
      align: 'left',
      render: (row) => row.tripCategory || <span className="text-muted-foreground">—</span>,
    },
    {
      key: 'notesCount',
      mobile: 'hidden',
      header: t('trips.notesCount'),
      group: 'record',
      align: 'right',
      defaultVisible: false,
      render: (row) =>
        row.notesCount ? (
          <span className="tabular-nums">{row.notesCount}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
  ];
}
