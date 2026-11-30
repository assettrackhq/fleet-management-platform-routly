import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { BarSeries, dailySeries } from '@/components/charts';
import { Card } from '@/components/ui';
import { useEcoFleet, useFuelOverview, useUnitFormatters } from '@/hooks';
import { PERIOD_KEYS, type Period } from '@/lib/range';
import { Text } from '@/tw';
import { Metric, MetricGrid } from './Metric';

/**
 * What the fleet did over the period, against the period before it.
 *
 * Lifted out of the Reports screen when that screen grew a catalogue and a
 * row of chosen counts: four figures, their changes and the shape of the
 * period are one idea, and they were taking half the file they lived in.
 *
 * Every figure is the same window, because a summary whose parts each cover a
 * different period is comparing nothing.
 */

interface FleetTotalsProps {
  range: { from: string; to: string };
  before: { from: string; to: string };
  /** Named here so the comparison line can say what it is comparing against. */
  period: Period;
  isEnabled?: boolean;
}

export function FleetTotals({ range, before, period, isEnabled = true }: FleetTotalsProps) {
  const { t, i18n } = useTranslation();
  const { formatVolume, formatDistance } = useUnitFormatters();

  const fuel = useFuelOverview({ ...range, groupBy: 'vehicle' }, isEnabled);
  const fuelBefore = useFuelOverview({ ...before, groupBy: 'vehicle' }, isEnabled);
  const byDay = useFuelOverview({ ...range, groupBy: 'date' }, isEnabled);
  const eco = useEcoFleet(range, isEnabled);
  const ecoBefore = useEcoFleet(before, isEnabled);

  const totals = fuel.data?.totals;
  const totalsBefore = fuelBefore.data?.totals;
  const driving = eco.data?.fleet;
  const drains = (totals?.drainCount ?? 0) + (totals?.suddenDrainCount ?? 0);
  const drainsBefore = (totalsBefore?.drainCount ?? 0) + (totalsBefore?.suddenDrainCount ?? 0);

  /**
   * "vs the 7 days before" — but not "vs the today before", which is what a
   * single sentence with the period dropped into it produces. Today's
   * comparison is yesterday and has to be said that way.
   */
  const periodKey = PERIOD_KEYS.find((entry) => entry.value === period)?.key ?? 'common.days7';
  const comparison =
    period === 'today'
      ? t('insights.vsYesterday')
      : t('insights.vsPrevious', { period: t(periodKey as 'common.days7').toLowerCase() });

  const days = useMemo(
    () => dailySeries(byDay.data?.rows, range, i18n.language),
    [byDay.data, range, i18n.language]
  );

  return (
    <>
      <Card className="mb-4">
        <MetricGrid>
          <Metric
            label={t('insights.fuel')}
            value={totals ? formatVolume(totals.fuelConsumed) : undefined}
            current={totals?.fuelConsumed}
            previous={totalsBefore?.fuelConsumed}
            isLoading={fuel.isLoading}
          />
          <Metric
            label={t('insights.distance')}
            value={totals ? formatDistance(totals.distance) : undefined}
            current={totals?.distance}
            previous={totalsBefore?.distance}
            higherIsBetter
            isLoading={fuel.isLoading}
          />
          <Metric
            label={t('insights.driving')}
            value={
              driving?.avgEcoScore == null
                ? t('common.notScored')
                : String(Math.round(driving.avgEcoScore))
            }
            current={driving?.avgEcoScore}
            previous={ecoBefore.data?.fleet.avgEcoScore}
            higherIsBetter
            detail={driving ? t('common.trip', { count: driving.tripCount }) : undefined}
            isLoading={eco.isLoading}
          />
          <Metric
            label={t('fuel.drains')}
            value={String(drains)}
            current={drains}
            previous={drainsBefore}
            isAlarming={drains > 0}
            isLoading={fuel.isLoading}
          />
        </MetricGrid>

        <Text className="text-caption text-surface-500 dark:text-surface-400">{comparison}</Text>
      </Card>

      {(byDay.isLoading || days.length > 1) && (
        <Card className="mb-4">
          <Text className="mb-2 text-callout font-semibold text-surface-900 dark:text-surface-100">
            {t('insights.fuelPerDay')}
          </Text>
          <BarSeries data={days} format={formatVolume} isLoading={byDay.isLoading} />
        </Card>
      )}
    </>
  );
}
