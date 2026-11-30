import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/app/dashboard/components/DashboardStates';
import { ScoreBadge } from '@/components/scoring/ScoreBadge';
import { EmptyState, Skeleton } from '@/components/ui';
import { useDrivingSummaries } from '@/hooks';
import type { DrivingParams } from '@/lib/api';
import { formatDateTime } from '@/lib/locale';
import { weekRanges } from './weeks';

interface DriverWeeklyTrendProps {
  driverId: string;
  from: string;
  to: string;
}

/**
 * The driver's score week by week. Each week is its own server summary
 * — the score over the week's own mileage and cost, with the org's minimum
 * mileage and metric — never an average of daily scores, which weighs a 2 km
 * Tuesday the same as a 400 km Friday.
 */
export function DriverWeeklyTrend({ driverId, from, to }: DriverWeeklyTrendProps) {
  const { t } = useTranslation();
  const weeks = useMemo(() => weekRanges(from, to), [from, to]);
  const params = useMemo<DrivingParams[]>(
    () => weeks.map((w) => ({ from: w.from, to: w.to, by: 'driver', driverIds: [driverId] })),
    [weeks, driverId]
  );
  const results = useDrivingSummaries(params);

  if (results.some((r) => r.isError)) {
    return (
      <ErrorState
        message={t('driving.loadFailed')}
        onRetry={() => {
          for (const r of results) if (r.isError) void r.refetch();
        }}
      />
    );
  }
  if (results.some((r) => !r.data)) {
    return <Skeleton className="h-11 w-full" aria-label={t('common.loading')} />;
  }

  const scored = weeks.flatMap((week, i) => {
    const rows = results[i].data?.rows ?? [];
    const row = rows.find((r) => r.id === driverId) ?? rows[0];
    return row && row.score !== null ? [{ week, row }] : [];
  });
  if (scored.length === 0) return <EmptyState title={t('driving.noData')} />;

  return (
    <ul className="space-y-1">
      {scored.map(({ week, row }) => (
        <li key={week.key} className="flex min-h-[44px] items-center gap-2 text-sm">
          <span className="flex-1 text-muted-foreground">
            {t('driving.weekOf', {
              date: formatDateTime(new Date(`${week.key}T00:00:00`), {
                day: 'numeric',
                month: 'short',
              }),
            })}
          </span>
          <ScoreBadge level={row.level} score={row.score} />
        </li>
      ))}
    </ul>
  );
}
