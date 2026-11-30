import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  Card,
  EmptyState,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import type { FuelGroupBy, FuelOverviewRow } from '@/lib/api';
import { formatNumber } from '@/lib/locale';
import { FuelQualityBadge } from './FuelQualityBadge';

function formatValue(value: number | null, suffix?: string) {
  if (value === null || value === undefined) return '—';
  return `${formatNumber(value, { maximumFractionDigits: 2 })}${suffix ?? ''}`;
}

interface FuelOverviewTableProps {
  rows: FuelOverviewRow[];
  groupBy: FuelGroupBy;
}

/**
 * Rows that consumed something, first.
 *
 * Grouped by vehicle the list is the whole fleet in name order, and on a fleet
 * where most trackers have no fuel sensor that means forty rows of zeros above
 * the fifteen that carry the answer. Dates keep their own order — a calendar
 * sorted by litres is not a calendar.
 */
function orderRows(rows: FuelOverviewRow[], groupBy: FuelGroupBy): FuelOverviewRow[] {
  if (groupBy === 'date') return rows;
  return [...rows].sort(
    (a, b) =>
      (b.fuelConsumed ?? 0) - (a.fuelConsumed ?? 0) || a.groupLabel.localeCompare(b.groupLabel)
  );
}

export function FuelOverviewTable({ rows, groupBy }: FuelOverviewTableProps) {
  const { t } = useTranslation();
  if (!rows.length) {
    return (
      <Card className="gap-0">
        <EmptyState title={t('fuel.noData')} />
      </Card>
    );
  }

  const ordered = orderRows(rows, groupBy);
  const withData = ordered.filter((r) => (r.fuelConsumed ?? 0) > 0).length;

  return (
    <Card className="overflow-hidden gap-0 py-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border p-4">
        <h3 className="text-lg font-semibold text-foreground">{t('fuel.breakdown')}</h3>
        {groupBy !== 'date' && (
          <p className="text-xs text-muted-foreground">
            {t('fuel.reportedOf', { count: withData, total: ordered.length })}
          </p>
        )}
      </div>
      <Table stickyHeader containerClassName="min-h-0 flex-1">
        <TableHeader>
          <TableRow>
            <TableHead className="text-left font-medium">
              {groupBy === 'date' ? t('common.date') : t('common.group')}
            </TableHead>
            <TableHead className="text-right font-medium">{t('fuel.liters')}</TableHead>
            <TableHead className="text-right font-medium">{t('fuel.distanceKm')}</TableHead>
            <TableHead className="text-right font-medium">{t('format.units.lPer100km')}</TableHead>
            <TableHead className="text-right font-medium">{t('fuel.avgFuel')}</TableHead>
            <TableHead className="text-right font-medium">{t('fuel.fills')}</TableHead>
            <TableHead className="text-right font-medium">{t('fuel.drains')}</TableHead>
            <TableHead className="text-right font-medium">{t('fuel.quality')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ordered.map((row) => {
            const label =
              groupBy === 'vehicle' && row.vehicleId ? (
                <Link
                  to="/dashboard/fuel/vehicles/$id"
                  params={{ id: row.vehicleId }}
                  className="text-foreground hover:underline"
                >
                  {row.groupLabel}
                </Link>
              ) : (
                row.groupLabel
              );

            return (
              <TableRow key={`${row.groupKey}-${row.date ?? ''}`} className="hover:bg-secondary/30">
                <TableCell className="text-foreground">{label}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatValue(row.fuelConsumed)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatValue(row.distance)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatValue(row.lPer100Km)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatValue(row.avgFuelLevel, ` ${t('format.units.l')}`)}
                </TableCell>
                <TableCell className="text-right tabular-nums">{row.fillCount}</TableCell>
                <TableCell className="text-right tabular-nums">{row.drainCount}</TableCell>
                <TableCell className="text-right">
                  <FuelQualityBadge value={row.quality} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}
