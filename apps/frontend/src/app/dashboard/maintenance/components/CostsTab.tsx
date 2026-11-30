import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RelatedChip } from '@/components/records';
import {
  EmptyState,
  Input,
  Label,
  SegmentedControl,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { useMaintenanceCosts } from '@/hooks';
import { UP_TO_ONE_DECIMAL } from '@/lib/constants';
import { formatNumber } from '@/lib/locale';
import { totalsByCurrency } from './costMath';
import { MaintenanceError } from './MaintenanceError';
import { isCalendarDay, presetRange } from './periodRange';

export type CostPreset = '30' | '90' | '365' | 'custom';

const MONEY = { minimumFractionDigits: 2, maximumFractionDigits: 2 } as const;

const cell = (value: number | null, currency?: string) =>
  value === null
    ? '—'
    : currency
      ? `${formatNumber(value, MONEY)} ${currency}`
      : formatNumber(value);

/**
 * What the fleet spent: a period, then one row per vehicle and currency with
 * the parts/labour split and cost per thousand kilometres. Totals stay per
 * currency — summing euros into dollars would lie.
 */
export function CostsTab() {
  const { t } = useTranslation();
  const [preset, setPreset] = useState<CostPreset>('90');
  const [custom, setCustom] = useState(() => presetRange('90'));

  const range = preset === 'custom' ? custom : presetRange(preset);
  // A cleared or half-typed date is no period: the query waits for a whole
  // one instead of building an Invalid Date and throwing mid-render.
  const isValidRange =
    isCalendarDay(range.from) && isCalendarDay(range.to) && range.from <= range.to;
  const query = useMemo(
    () =>
      isValidRange
        ? {
            from: new Date(`${range.from}T00:00:00`).toISOString(),
            to: new Date(`${range.to}T23:59:59`).toISOString(),
          }
        : { from: '', to: '' },
    [isValidRange, range.from, range.to]
  );
  const costsQuery = useMaintenanceCosts(query, { enabled: isValidRange });

  const rows = costsQuery.data?.rows ?? [];
  const totals = useMemo(() => totalsByCurrency(rows), [rows]);

  const presets = [
    { value: '30' as const, label: t('maintenance.last30') },
    { value: '90' as const, label: t('maintenance.last90') },
    { value: '365' as const, label: t('maintenance.last365') },
    { value: 'custom' as const, label: t('maintenance.custom') },
  ];

  return (
    <div className="flex flex-col gap-3">
      <SegmentedControl
        options={presets}
        value={preset}
        onChange={setPreset}
        stretch={false}
        aria-label={t('maintenance.period')}
      />
      {preset === 'custom' && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor="costs-from">{t('maintenance.from')}</Label>
            <Input
              id="costs-from"
              type="date"
              className="min-h-[44px]"
              value={custom.from}
              onChange={(e) => setCustom({ ...custom, from: e.target.value })}
            />
          </div>
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor="costs-to">{t('maintenance.to')}</Label>
            <Input
              id="costs-to"
              type="date"
              className="min-h-[44px]"
              value={custom.to}
              onChange={(e) => setCustom({ ...custom, to: e.target.value })}
            />
          </div>
        </div>
      )}

      {!isValidRange ? null : costsQuery.isLoading ? (
        <Skeleton className="h-44 w-full" />
      ) : costsQuery.isError ? (
        <MaintenanceError onRetry={() => void costsQuery.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title={t('maintenance.costsEmpty')} />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-left">{t('common.vehicle')}</TableHead>
                <TableHead className="text-right">{t('maintenance.costServices')}</TableHead>
                <TableHead className="text-right">{t('maintenance.grandTotal')}</TableHead>
                <TableHead className="text-right">{t('maintenance.costParts')}</TableHead>
                <TableHead className="text-right">{t('maintenance.costLabour')}</TableHead>
                <TableHead className="text-right">{t('maintenance.costDistance')}</TableHead>
                <TableHead className="text-right">{t('maintenance.costPer1000km')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={`${row.vehicleId}|${row.currency}`}>
                  <TableCell className="font-medium text-foreground">
                    <RelatedChip
                      type="vehicle"
                      id={row.vehicleId}
                      label={row.name ?? row.vehicleId}
                    />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{row.records}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {cell(row.costTotal, row.currency)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {cell(row.costParts, row.currency)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {cell(row.costLabour, row.currency)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(row.distanceKm, UP_TO_ONE_DECIMAL)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {row.per1000km === null ? '—' : cell(row.per1000km, row.currency)}
                  </TableCell>
                </TableRow>
              ))}
              {totals.map((total) => (
                <TableRow key={`total|${total.currency}`} className="bg-secondary/40 font-medium">
                  <TableCell className="text-foreground">
                    {t('reports.total')} ({total.currency})
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{total.records}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {cell(total.costTotal, total.currency)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {cell(total.costParts, total.currency)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {cell(total.costLabour, total.currency)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(total.distanceKm, UP_TO_ONE_DECIMAL)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {total.per1000km === null ? '—' : cell(total.per1000km, total.currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
