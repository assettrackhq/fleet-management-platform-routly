import { Link, useParams } from '@tanstack/react-router';
import { lazy, Suspense, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/app/dashboard/components/DashboardStates';
import { DocumentExpiry } from '@/components/expiry/DocumentExpiry';
import { ScoreBadge } from '@/components/scoring/ScoreBadge';
import { withStableColors } from '@/components/scoring/scoreMath';
import {
  Button,
  Card,
  ChartSkeleton,
  PageBody,
  PageHeader,
  PageShell,
  Skeleton,
} from '@/components/ui';
import { useDriver, useDrivingCriteria, useDrivingSummary } from '@/hooks';
import { getDefaultRange } from '@/lib/dates';
import { DriverActivity } from './DriverActivity';
import { DriverWeeklyTrend } from './DriverWeeklyTrend';

const CriteriaDonut = lazy(() =>
  import('@/components/scoring/CriteriaDonut').then((mod) => ({
    default: mod.CriteriaDonut,
  }))
);

/**
 * Driver card: score + level, weekly trend, criteria donut, recent
 * violations, trips. Linked from the ranking and the violations table. Every
 * score on it is the server's — the period summary and one summary per week.
 */
export default function DriverDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams({ strict: false });
  const driverId = id as string;
  const range = useMemo(() => getDefaultRange(30), []);

  const driver = useDriver(driverId);
  const summary = useDrivingSummary({ ...range, by: 'driver', driverIds: [driverId] });
  const meta = useDrivingCriteria(range);
  const criteria = useMemo(
    () => withStableColors(summary.data?.criteria ?? [], meta.data),
    [summary.data, meta.data]
  );

  const error = driver.error ?? summary.error;
  if (error)
    return (
      <PageShell>
        <PageBody>
          <ErrorState
            message={t('driving.loadFailed')}
            onRetry={() => {
              driver.refetch();
              summary.refetch();
            }}
          />
        </PageBody>
      </PageShell>
    );
  if (!driver.data || !summary.data) {
    return (
      <PageShell>
        <PageBody>
          <Card className="gap-2 p-4" aria-label={t('common.loading')}>
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </Card>
        </PageBody>
      </PageShell>
    );
  }

  const row = summary.data.rows.find((r) => r.id === driverId) ?? summary.data.rows[0] ?? null;

  return (
    <PageShell>
      <PageBody>
        <PageHeader
          title={driver.data.name}
          actions={
            <Button variant="outline" asChild>
              <Link to="/dashboard/drivers">{t('common.drivers')}</Link>
            </Button>
          }
        />
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-5">
          <Card className="gap-0 p-4 lg:col-span-2">
            <h3 className="mb-2 text-sm font-medium text-muted-foreground">{t('driving.score')}</h3>
            <div className="flex items-center gap-3">
              <span className="text-4xl font-semibold tabular-nums">{row?.score ?? '—'}</span>
              <ScoreBadge level={row?.level ?? null} score={null} />
            </div>
            {/* The licence date is editable in the driver modal already; the
                card only reads it, with the same warning bands as vehicles. */}
            {driver.data.licenseExpiry != null && (
              <div className="mt-4 border-t border-border pt-2">
                <ul className="flex flex-col gap-1">
                  <DocumentExpiry
                    label={t('drivers.licenseExpiry')}
                    expiry={driver.data.licenseExpiry}
                  />
                </ul>
              </div>
            )}
            <h3 className="mt-4 mb-2 text-sm font-medium text-muted-foreground">
              {t('driving.weeklyTrend')}
            </h3>
            <DriverWeeklyTrend driverId={driverId} from={range.from} to={range.to} />
          </Card>
          <div className="lg:col-span-3">
            <Suspense fallback={<ChartSkeleton label={t('common.loadingChart')} />}>
              <CriteriaDonut criteria={criteria} />
            </Suspense>
          </div>
        </div>
        <DriverActivity driverId={driverId} from={range.from} to={range.to} />
      </PageBody>
    </PageShell>
  );
}
