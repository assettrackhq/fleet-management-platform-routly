import { Fuel, Gauge, Hourglass, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StatStrip, type StripFigure } from '@/components/ui';
import type { FleetEcoSummary } from '@/lib/api';
import { ONE_DECIMAL, WHOLE } from '@/lib/constants';
import { formatDuration } from '@/lib/formatters';
import { formatNumber } from '@/lib/locale';
import { fuelEfficiency, harshEventRate, idleMinutes, severityTextClass } from './utils';

interface EcoFleetSummaryProps {
  fleet: FleetEcoSummary | null | undefined;
  isLoading?: boolean;
}

/** The efficiency tab's headline, in the same strip as the ranking tabs'. */
export function EcoFleetSummary({ fleet, isLoading = false }: EcoFleetSummaryProps) {
  const { t } = useTranslation();
  const score = fleet?.avgEcoScore ?? null;
  const level = fleet?.level ?? null;
  const lpk = fuelEfficiency(fleet?.totals);
  const idle = idleMinutes(fleet?.totals);
  const harshRate = harshEventRate(fleet?.totals);

  // The fleet score keeps its severity colour by carrying it on the value
  // itself: only this one figure is a judgement.
  const figures: StripFigure[] = [
    {
      key: 'score',
      icon: Gauge,
      label: t('eco.fleetScore'),
      value: (
        <span className={severityTextClass(level)}>
          {score !== null ? `${formatNumber(score, WHOLE)} / 100` : '—'}
        </span>
      ),
      detail: level
        ? `${t(`eco.levels.${level}`)} · ${t('kpi.trips', { count: fleet?.tripCount ?? 0 })}`
        : t('eco.noScoredTrips'),
    },
    {
      key: 'fuel',
      icon: Fuel,
      label: t('eco.fuelEfficiency'),
      value: lpk !== null ? formatNumber(lpk, ONE_DECIMAL) : '—',
      detail: t('format.units.lPer100km'),
    },
    // Hours and minutes: forty thousand minutes is a number nobody can picture.
    {
      key: 'idle',
      icon: Hourglass,
      label: t('eco.idleTime'),
      value: formatDuration(idle * 60),
      detail: t('eco.idleTotal'),
    },
    {
      key: 'harsh',
      icon: TriangleAlert,
      label: t('eco.harshRate'),
      value: harshRate !== null ? formatNumber(harshRate, ONE_DECIMAL) : '—',
      detail: t('eco.eventsPer100km'),
    },
  ];

  return <StatStrip figures={figures} isLoading={isLoading} />;
}
