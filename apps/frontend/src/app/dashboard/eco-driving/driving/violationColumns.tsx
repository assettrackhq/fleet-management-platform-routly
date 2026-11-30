import { Link } from '@tanstack/react-router';
import type { TFunction } from 'i18next';
import { type RecordColumn, RelatedChip, recordHref } from '@/components/records';
import { criterionTextClass } from '@/components/scoring/scoreMath';
import { ONE_DECIMAL } from '@/lib/constants';
import { formatDuration } from '@/lib/formatters';
import { formatDateTime, formatNumber, formatTime } from '@/lib/locale';
import {
  COLUMN_LABEL,
  type FlatViolation,
  formatMagnitude,
  severityLabelKey,
  type ViolationColumnId,
} from '@/lib/violationFormat';

/** The violation log's id in the column preferences. */
export const VIOLATIONS_TABLE_ID = 'violations';

type Column = RecordColumn<FlatViolation> & { key: ViolationColumnId };

const figure = (value: string) => <span className="whitespace-nowrap tabular-nums">{value}</span>;

/**
 * The violation log's columns. The start opens the violation's own page — its
 * activity, replayed around the moment — and is the row's link; a row click
 * opens it in the panel. The feed never geocodes, so the address columns stay
 * off until asked for and say so rather than staying blank.
 */
export function buildViolationColumns(
  t: TFunction,
  colorBySlug: Map<string, number>
): RecordColumn<FlatViolation>[] {
  const columns: Column[] = [
    {
      key: 'begin',
      mobile: 'primary',
      header: t(COLUMN_LABEL.begin),
      render: (row) =>
        figure(`${formatDateTime(new Date(row.dateTime))} ${formatTime(new Date(row.dateTime))}`),
      href: (row) => recordHref('activity', row.activityId),
    },
    {
      key: 'end',
      mobile: 'hidden',
      header: t(COLUMN_LABEL.end),
      render: (row) => (
        <span className="whitespace-nowrap tabular-nums text-muted-foreground">
          {row.endTime ? formatTime(new Date(row.endTime)) : '—'}
        </span>
      ),
    },
    {
      key: 'vehicle',
      mobile: 'title',
      header: t(COLUMN_LABEL.vehicle),
      render: (row) => (
        <RelatedChip
          type="vehicle"
          id={row.vehicle.id}
          label={row.vehicle.name ?? row.vehicle.id}
        />
      ),
    },
    {
      key: 'driver',
      mobile: 'primary',
      header: t(COLUMN_LABEL.driver),
      render: (row) =>
        row.driver ? (
          <Link
            to="/dashboard/drivers/$id"
            params={{ id: row.driver.id }}
            onClick={(event) => event.stopPropagation()}
            className="hover:underline"
          >
            {row.driver.name ?? t('common.unassigned')}
          </Link>
        ) : (
          <span className="text-muted-foreground">{t('common.unassigned')}</span>
        ),
    },
    {
      key: 'criterion',
      mobile: 'status',
      header: t(COLUMN_LABEL.criterion),
      render: (row) => (
        <span className="whitespace-nowrap">
          <span className={criterionTextClass(colorBySlug.get(row.criterion.slug) ?? 0)}>
            {row.criterion.name}
          </span>{' '}
          <span className="text-xs text-muted-foreground">{t(severityLabelKey(row.severity))}</span>
        </span>
      ),
    },
    {
      key: 'duration',
      mobile: 'primary',
      header: t(COLUMN_LABEL.duration),
      align: 'right',
      render: (row) => figure(formatDuration(row.durationSec)),
    },
    {
      key: 'magnitude',
      mobile: 'hidden',
      header: t(COLUMN_LABEL.magnitude),
      align: 'right',
      render: (row) => figure(formatMagnitude(row)),
    },
    {
      key: 'distance',
      mobile: 'hidden',
      header: t(COLUMN_LABEL.distance),
      align: 'right',
      render: (row) => figure(formatNumber(row.distanceKm, ONE_DECIMAL)),
    },
    {
      key: 'weight',
      mobile: 'hidden',
      header: t(COLUMN_LABEL.weight),
      align: 'right',
      render: (row) => figure(formatNumber(row.weight, ONE_DECIMAL)),
    },
    {
      key: 'cost',
      mobile: 'hidden',
      header: t(COLUMN_LABEL.cost),
      align: 'right',
      render: (row) => figure(formatNumber(row.cost, ONE_DECIMAL)),
    },
    {
      key: 'fromAddr',
      mobile: 'hidden',
      header: t(COLUMN_LABEL.fromAddr),
      defaultVisible: false,
      render: () => <span className="text-muted-foreground">{t('driving.unknownPlace')}</span>,
    },
    {
      key: 'toAddr',
      mobile: 'hidden',
      header: t(COLUMN_LABEL.toAddr),
      defaultVisible: false,
      render: () => <span className="text-muted-foreground">{t('driving.unknownPlace')}</span>,
    },
  ];
  return columns;
}
