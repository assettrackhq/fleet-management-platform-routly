import { ChartPie, Gauge, Route, TrendingDown, TrendingUp, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { topImpact } from '@/components/scoring/scoreMath';
import { StatStrip, type StripFigure } from '@/components/ui';
import type { DrivingSummaryResponse } from '@/lib/api';
import { UP_TO_ONE_DECIMAL, WHOLE } from '@/lib/constants';
import { formatNumber } from '@/lib/locale';
import { cn } from '@/lib/utils';

const PERCENT = { style: 'percent', maximumFractionDigits: 0 } as const;

interface ObjectsFiguresProps {
  summary: DrivingSummaryResponse | undefined;
  /** A refetch in flight: the old figures dim until the new ones land. */
  isFetching: boolean;
}

/**
 * The ranking's headline in one strip: the fleet's average with its drift
 * across the period, how much driving it rests on, how often the rules were
 * broken, and which criterion cost the most points.
 */
export function ObjectsFigures({ summary, isFetching }: ObjectsFiguresProps) {
  const { t } = useTranslation();
  const fleet = summary?.fleet;
  const trend = summary?.trend;
  const change = trend?.changePct ?? null;
  const costliest = summary ? topImpact(summary.criteria, 1).slices[0] : undefined;

  const figures: StripFigure[] = [
    {
      key: 'score',
      icon: change === null ? Gauge : change >= 0 ? TrendingUp : TrendingDown,
      iconClassName: change === null ? undefined : change >= 0 ? 'text-success' : 'text-error',
      label: t('driving.avgScore'),
      value: fleet?.avgScore != null ? formatNumber(fleet.avgScore, WHOLE) : '—',
      detail:
        change !== null && trend?.first != null && trend.second != null
          ? t('driving.trendDetail', {
              change: formatNumber(change, { ...PERCENT, signDisplay: 'exceptZero' }),
              first: formatNumber(trend.first, WHOLE),
              second: formatNumber(trend.second, WHOLE),
            })
          : undefined,
    },
    {
      key: 'trips',
      icon: Route,
      label: t('eco.trips'),
      value: fleet ? formatNumber(fleet.trips) : '—',
      detail: fleet
        ? `${formatNumber(fleet.distanceKm, WHOLE)} ${t('format.units.km')}`
        : undefined,
    },
    {
      key: 'violations',
      icon: TriangleAlert,
      iconClassName: fleet && fleet.violations > 0 ? 'text-warning' : undefined,
      label: t('driving.violations'),
      value: fleet ? formatNumber(fleet.violations) : '—',
      detail: fleet
        ? t('driving.per100km', {
            value: formatNumber(fleet.violationsPer100km, UP_TO_ONE_DECIMAL),
          })
        : undefined,
    },
    {
      key: 'costliest',
      icon: ChartPie,
      label: t('driving.topCriterion'),
      value: costliest?.name ?? '—',
      detail: costliest
        ? t('driving.shareOfLoss', { share: formatNumber(costliest.share, PERCENT) })
        : undefined,
    },
  ];

  return (
    <StatStrip
      figures={figures}
      isLoading={!summary}
      className={cn('transition-opacity', isFetching && 'opacity-60')}
    />
  );
}
