import { useTranslation } from 'react-i18next';
import { Card, Skeleton } from '@/components/ui';
import { useUnitFormatters } from '@/hooks';
import { formatDuration } from '@/lib/format';
import { View } from '@/tw';
import {
  DRIVING_LEVEL_KEYS,
  type DrivingFleetSummary,
  type DrivingTrend,
  levelForScore,
} from '@/types';
import { Metric, MetricGrid } from './Metric';
import { ScoreSummary } from './ScoreSummary';

/**
 * The fleet's driving, in one card.
 *
 * The score answers "how is it going" and the four figures under it answer
 * "of what" — a score is an average of things that happened, and an average
 * nobody can decompose is a number to nod at rather than act on. Violations
 * are what anyone can do something about this week; distance is what the
 * other figures are relative to, and the per-100-km rates are what make two
 * weeks of different mileage comparable at all.
 *
 * Everything here is measured against the window's own first half, which is
 * the only reason any of it means anything: 84 is neither good nor bad, and
 * "84, down from 89" is a conversation. The halves come from the API's trend
 * block rather than a second request for the window before this one.
 */

interface FleetScoreCardProps {
  fleet: DrivingFleetSummary;
  trend?: DrivingTrend | null;
  /** The period in words, e.g. "over 7 days". */
  period: string;
}

/**
 * The same card, before its numbers arrive.
 *
 * Written out rather than swapped for a stack of generic cards, because the
 * point of a skeleton is that the screen does not rearrange itself when the
 * data lands — a ring-shaped hole where the ring goes, four figure-shaped
 * holes under it.
 */
export function FleetScoreCardSkeleton() {
  return (
    <Card className="mb-4">
      <View className="flex-row items-center">
        <Skeleton className="h-[76px] w-[76px] rounded-full" />
        <View className="ml-4 flex-1">
          <Skeleton className="mb-2 h-4 w-24" />
          <Skeleton className="h-3 w-32" />
        </View>
      </View>

      <View className="mt-4 border-t border-surface-200 pt-4 dark:border-surface-750">
        <MetricGrid>
          <Metric isLoading />
          <Metric isLoading />
          <Metric isLoading />
          <Metric isLoading />
        </MetricGrid>
      </View>
    </Card>
  );
}

export function FleetScoreCard({ fleet, trend, period }: FleetScoreCardProps) {
  const { t } = useTranslation();
  const { formatDistance } = useUnitFormatters();

  const level = levelForScore(fleet.avgScore);

  return (
    <Card className="mb-4">
      <ScoreSummary
        score={fleet.avgScore}
        level={level}
        levelLabel={level ? t(DRIVING_LEVEL_KEYS[level]) : t('common.notScored')}
        trend={trend}
        tripCount={fleet.trips}
        period={period}
      />

      <View className="mt-4 border-t border-surface-200 pt-4 dark:border-surface-750">
        <MetricGrid>
          <Metric
            label={t('driving.violations')}
            value={String(fleet.violations)}
            isAlarming={fleet.violations > 0}
          />
          <Metric
            label={t('driving.violationsPer100km')}
            value={fleet.violationsPer100km.toFixed(1)}
          />
          <Metric
            label={t('driving.costPer100km')}
            value={fleet.costPer100km.toFixed(1)}
            detail={formatDuration(fleet.durationSec)}
          />
          {/* What the rates above are relative to. */}
          <Metric
            label={t('insights.distance')}
            value={formatDistance(fleet.distanceKm)}
            higherIsBetter
          />
        </MetricGrid>
      </View>
    </Card>
  );
}
