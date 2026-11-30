import { Link } from '@tanstack/react-router';
import type { TFunction } from 'i18next';
import { ExternalLink } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { RecordColumn, RecordSort } from '@/components/records';
import { RelatedChip } from '@/components/records';
import { ScoreBadge } from '@/components/scoring/ScoreBadge';
import { criterionTextClass } from '@/components/scoring/scoreMath';
import type { DrivingSummaryRow } from '@/lib/api';
import { ONE_DECIMAL } from '@/lib/constants';
import { formatDuration } from '@/lib/formatters';
import { formatNumber } from '@/lib/locale';
import { collectSlugs, sortObjects, UNASSIGNED_DRIVER_ID } from './objectsView';
import { RankingTable } from './RankingTable';

export interface ObjectsTableProps {
  by: 'drivers' | 'vehicles';
  rows: DrivingSummaryRow[];
  /** Names and stable hues from the unfiltered criteria list. */
  nameBySlug: Map<string, string>;
  colorBySlug: Map<string, number>;
  /** The record open in the panel, highlighted in the ranking. */
  selectedId?: string | null;
  onRowClick: (row: DrivingSummaryRow) => void;
  isFetching: boolean;
}

function cellText(count: number, amount: number, cost: number): string {
  return `${count} · ${formatNumber(amount, ONE_DECIMAL)} (${formatNumber(cost, ONE_DECIMAL)})`;
}

const figure = (value: string | number) => (
  <span className="whitespace-nowrap tabular-nums">{value}</span>
);

interface ColumnDeps
  extends Omit<ObjectsTableProps, 'rows' | 'isFetching' | 'selectedId' | 'onRowClick'> {
  slugs: string[];
}

function buildColumns(t: TFunction, deps: ColumnDeps): RecordColumn<DrivingSummaryRow>[] {
  const { by, slugs, nameBySlug, colorBySlug } = deps;
  return [
    {
      key: 'name',
      header: by === 'drivers' ? t('common.driver') : t('common.vehicle'),
      render: (row) => (
        <div className="flex min-h-[44px] items-center gap-1 font-medium">
          <span className="flex min-h-[44px] flex-1 items-center text-left text-foreground">
            {row.name ?? t('common.unassigned')}
          </span>
          {/* No card for trips without a driver: the row opens no record. */}
          {by === 'drivers' && row.id && row.id !== UNASSIGNED_DRIVER_ID ? (
            <Link
              to="/dashboard/drivers/$id"
              params={{ id: row.id }}
              aria-label={t('driving.viewDriver')}
              onClick={(event) => event.stopPropagation()}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center text-muted-foreground hover:text-foreground"
            >
              <ExternalLink className="h-4 w-4" />
            </Link>
          ) : null}
          {/* A vehicle opens the way any vehicle named elsewhere does. */}
          {by === 'vehicles' && row.id ? (
            <RelatedChip type="vehicle" id={row.id} label={t('driving.viewVehicle')} />
          ) : null}
        </div>
      ),
    },
    { key: 'trips', header: t('eco.trips'), align: 'right', render: (row) => figure(row.trips) },
    {
      key: 'distance',
      mobile: 'primary',
      header: `${t('driving.mileage')}, ${t('format.units.km')}`,
      align: 'right',
      render: (row) => figure(formatNumber(row.distanceKm, ONE_DECIMAL)),
    },
    {
      key: 'duration',
      mobile: 'primary',
      header: t('common.duration'),
      align: 'right',
      render: (row) => figure(formatDuration(row.durationSec)),
    },
    ...slugs.map(
      (slug): RecordColumn<DrivingSummaryRow> => ({
        key: slug,
        header: (
          <span className={criterionTextClass(colorBySlug.get(slug) ?? 0)}>
            {nameBySlug.get(slug) ?? slug}
          </span>
        ),
        align: 'right',
        sortable: true,
        render: (row) => {
          const cell = row.criteria[slug];
          return figure(cell ? cellText(cell.count, cell.amount, cell.cost) : '—');
        },
      })
    ),
    {
      key: 'score',
      mobile: 'status',
      header: t('driving.score'),
      align: 'right',
      sortable: true,
      render: (row) => <ScoreBadge level={row.level} score={row.score} />,
    },
  ];
}

/**
 * One shared ranking for the drivers and vehicles tabs: trips, mileage, time,
 * a `count · amount (cost)` column per criterion richest-first, and the score
 * badge — the server's, verbatim. The rows hold only the criteria the summary
 * was asked for, so the columns follow the criteria filter. Worst score first;
 * a criterion column sorts most expensive first. A row opens its driver or
 * vehicle in the panel, and the name cell's own link still opens the full page.
 */
export function ObjectsTable({ rows, isFetching, ...deps }: ObjectsTableProps) {
  const { t } = useTranslation();
  const [sort, setSort] = useState<RecordSort>({ field: 'score', direction: 'asc' });

  const slugs = useMemo(() => collectSlugs(rows), [rows]);
  const view = useMemo(
    () => sortObjects(rows, { column: sort.field, asc: sort.direction === 'asc' }),
    [rows, sort]
  );
  const columns = buildColumns(t, { ...deps, slugs });

  return (
    <RankingTable
      tableId={deps.by === 'drivers' ? 'eco-drivers' : 'eco-vehicles'}
      title={deps.by === 'drivers' ? t('driving.driversRanking') : t('driving.vehiclesRanking')}
      columns={columns}
      rows={view}
      rowKey={(row) => row.id ?? UNASSIGNED_DRIVER_ID}
      selectedId={deps.selectedId}
      // A driverless row stands for trips, not a record: it opens no panel.
      onSelect={(row) => {
        if (row.id !== UNASSIGNED_DRIVER_ID) deps.onRowClick(row);
      }}
      sort={sort}
      onSortChange={(next) =>
        setSort(
          next.field === sort.field
            ? next
            : { field: next.field, direction: next.field === 'score' ? 'asc' : 'desc' }
        )
      }
      emptyTitle={t('driving.noData')}
      isFetching={isFetching}
    />
  );
}
