import { Droplet, Fuel, Gauge, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StatStrip, type StripFigure } from '@/components/ui';
import type { FuelOverviewRow } from '@/lib/api';
import { UP_TO_ONE_DECIMAL, WHOLE } from '@/lib/constants';
import { formatNumber } from '@/lib/locale';

interface FuelKpiCardsProps {
  totals: FuelOverviewRow | null;
  currency?: string;
  isLoading?: boolean;
}

/**
 * The window's fuel in one strip.
 *
 * Five cards of about 110px each carried five numbers and two sentences. The
 * cost is the litres in money, so it rides beside them; the average tank
 * level qualifies the fills; and the drain hint said "potential leakage or
 * theft" whether there were drains or not. Four cells now, each a figure and
 * the one qualifier that changes how it reads.
 */
export function FuelKpiCards({ totals, currency, isLoading = false }: FuelKpiCardsProps) {
  const { t } = useTranslation();
  const litres = t('format.units.l');

  const cost =
    totals?.fuelCost !== null && totals?.fuelCost !== undefined
      ? t('fuel.costDetail', {
          cost: `${formatNumber(totals.fuelCost, WHOLE)} ${currency ?? ''}`.trim(),
        })
      : undefined;
  const efficiency =
    totals?.lPer100Km !== null && totals?.lPer100Km !== undefined
      ? `${formatNumber(totals.lPer100Km, UP_TO_ONE_DECIMAL)} ${t('format.units.lPer100km')}`
      : '—';
  const tankLevel =
    totals?.avgFuelLevel !== null && totals?.avgFuelLevel !== undefined
      ? t('fuel.tankDetail', { level: formatNumber(totals.avgFuelLevel, WHOLE) })
      : undefined;
  const sudden = totals?.suddenDrainCount ?? 0;

  const figures: StripFigure[] = [
    {
      key: 'consumed',
      icon: Fuel,
      label: t('fuel.consumed'),
      value: totals ? `${formatNumber(totals.fuelConsumed, WHOLE)} ${litres}` : '—',
      detail: cost ?? (totals ? t('fuel.noPriceShort') : undefined),
    },
    {
      key: 'efficiency',
      icon: Gauge,
      label: t('fuel.efficiency'),
      value: efficiency,
      detail: efficiency === '—' ? t('fuel.noDistanceShort') : undefined,
    },
    {
      key: 'fills',
      icon: Droplet,
      label: t('fuel.fills'),
      value: totals ? formatNumber(totals.fillCount) : '—',
      detail: tankLevel,
    },
    {
      key: 'drains',
      icon: TriangleAlert,
      label: t('fuel.suddenDrains'),
      value: totals ? formatNumber(sudden) : '—',
      detail: sudden > 0 ? t('fuel.suddenDrainsHint') : undefined,
      iconClassName: sudden > 0 ? 'text-error' : undefined,
    },
  ];

  return <StatStrip figures={figures} isLoading={isLoading && !totals} />;
}
