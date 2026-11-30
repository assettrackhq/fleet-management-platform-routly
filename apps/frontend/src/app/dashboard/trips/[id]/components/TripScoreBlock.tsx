import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScoreBadge } from '@/components/scoring/ScoreBadge';
import { criterionTextClass } from '@/components/scoring/scoreMath';
import { Card, Skeleton } from '@/components/ui';
import { useDrivingCriteria, useTripDrivingScore } from '@/hooks';
import { ONE_DECIMAL } from '@/lib/constants';
import { getDefaultRange } from '@/lib/dates';
import { formatNumber } from '@/lib/locale';

/**
 * Trip Driving Score: the trip's own score/level/violations/cost plus
 * a mini per-criterion breakdown, in the trip card next to the metadata form.
 * Criterion names and hues are the organisation's (the criteria list the
 * ranking uses), so a criterion reads the same here as on the driving page.
 */
export function TripScoreBlock({ tripId }: { tripId: string }) {
  const { t } = useTranslation();
  const { data, isLoading, error } = useTripDrivingScore(tripId);
  const range = useMemo(() => getDefaultRange(7), []);
  const meta = useDrivingCriteria(range);
  const metaBySlug = useMemo(() => new Map((meta.data ?? []).map((c) => [c.slug, c])), [meta.data]);

  if (isLoading) {
    return (
      <Card className="gap-0 p-4" aria-label={t('common.loading')}>
        <Skeleton className="h-11 w-full" />
      </Card>
    );
  }
  if (error || !data) return null;
  // No score yet: one titled line, not a tall empty card beside the fields.
  if (data.score === null && data.violations === 0) {
    return (
      <Card className="gap-0 p-4">
        <h3 className="text-sm font-medium text-muted-foreground">{t('driving.tripScore')}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{t('driving.tripNoScore')}</p>
      </Card>
    );
  }

  const entries = Object.entries(data.criteria ?? {});

  return (
    <Card className="gap-0 p-4">
      <h3 className="mb-2 text-sm font-medium text-muted-foreground">{t('driving.tripScore')}</h3>
      <div className="flex items-center gap-3">
        <span className="text-3xl font-semibold tabular-nums">{data.score ?? '—'}</span>
        <ScoreBadge level={data.level} score={null} />
        <span className="ml-auto text-sm text-muted-foreground tabular-nums">
          {t('driving.violations')}: {data.violations} · {t('driving.cost')}{' '}
          {formatNumber(data.cost, ONE_DECIMAL)}
        </span>
      </div>
      {entries.length > 0 && (
        <ul className="mt-2 space-y-1">
          {entries.map(([slug, cell]) => (
            <li key={slug} className="flex items-center gap-2 text-sm">
              <span className={criterionTextClass(metaBySlug.get(slug)?.colorIndex ?? 0)}>
                {metaBySlug.get(slug)?.name ?? slug}
              </span>
              <span className="ml-auto text-muted-foreground tabular-nums">
                {cell.count} · {formatNumber(cell.amount, ONE_DECIMAL)} (
                {formatNumber(cell.cost, ONE_DECIMAL)})
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
