import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@routly/ui';
import { lazy, type ReactNode, Suspense, useId, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ListError } from '@/app/dashboard/components';
import { Card, ChartSkeleton } from '@/components/ui';
import { useFuelEvents, useFuelQuality, useFuelTimeseries } from '@/hooks';
import { loadFailed } from '@/lib/loadFailed';
import { FuelEventsTable } from '../events/components/FuelEventsTable';
import { asOverviewRows, toIsoRange, totalsOf } from '../utils';
import { FuelKpiCards } from './FuelKpiCards';
import { FuelQualityBadge } from './FuelQualityBadge';

const FuelVehicleCharts = lazy(() =>
  import('./FuelVehicleCharts').then((mod) => ({ default: mod.FuelVehicleCharts }))
);

export type FuelBucket = 'day' | 'week';

interface FuelVehicleViewProps {
  vehicleId: string;
  /** Local days, `YYYY-MM-DD`. */
  range: { from: string; to: string };
  bucket: FuelBucket;
  onBucketChange: (bucket: FuelBucket) => void;
  /** The period control, where the host has its own; the vehicle page keeps its period above. */
  rangeField?: ReactNode;
}

/**
 * One vehicle's fuel: data quality, the KPIs, the consumption charts and the
 * fills and drains. Shared by the fuel module's vehicle page and the vehicle
 * page's Fuel tab, which differ only in who owns the period.
 */
export function FuelVehicleView({
  vehicleId,
  range,
  bucket,
  onBucketChange,
  rangeField,
}: FuelVehicleViewProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  const iso = toIsoRange(range.from, range.to);

  const timeseries = useFuelTimeseries({ vehicleId, ...iso, bucket }, !!vehicleId);
  const events = useFuelEvents({ page: 1, limit: 50, ...iso, vehicleId }, !!vehicleId);
  const quality = useFuelQuality({ ...iso, vehicleId }, !!vehicleId);
  const queries = [timeseries, events, quality];

  const qualityRow = quality.data?.rows?.[0];
  const rows = useMemo(() => asOverviewRows(timeseries.data?.rows ?? []), [timeseries.data]);
  const totals = useMemo(() => totalsOf(rows), [rows]);

  return (
    <div className="space-y-3">
      <Card className="grid grid-cols-2 gap-3 p-4 md:grid-cols-4">
        {rangeField ? <div className="col-span-2">{rangeField}</div> : null}
        <div>
          <label htmlFor={`${fieldId}-bucket`} className="text-xs text-muted-foreground">
            {t('fuel.bucket')}
          </label>
          <Select value={bucket} onValueChange={(value) => onBucketChange(value as FuelBucket)}>
            <SelectTrigger id={`${fieldId}-bucket`} className="mt-1">
              <SelectValue placeholder={t('fuel.bucket')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="day">{t('fuel.daily')}</SelectItem>
              <SelectItem value="week">{t('fuel.weekly')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col justify-center">
          {/* A caption over a read-only badge, not a form field: there is no
              control for a label to point at. */}
          <span className="text-xs text-muted-foreground">{t('fuel.quality')}</span>
          {qualityRow ? (
            <div className="mt-2">
              <FuelQualityBadge value={qualityRow.quality} />
            </div>
          ) : (
            <span className="mt-2 text-sm text-muted-foreground">—</span>
          )}
        </div>
      </Card>

      {/* A failed request is not a vehicle that burned nothing: no zero KPIs,
          no empty chart, no "no events" over an answer that never came. */}
      {queries.some(loadFailed) ? (
        <Card className="gap-0">
          <ListError
            onRetry={() => {
              for (const query of queries) query.refetch();
            }}
          />
        </Card>
      ) : (
        <>
          <FuelKpiCards totals={totals} currency={timeseries.data?.currency} />

          <Suspense fallback={<ChartSkeleton label={t('common.loadingChart')} />}>
            <FuelVehicleCharts
              rows={rows}
              title={bucket === 'week' ? t('fuel.consumptionTrend') : undefined}
            />
          </Suspense>

          <FuelEventsTable rows={events.data?.data ?? []} />
        </>
      )}
    </div>
  );
}
