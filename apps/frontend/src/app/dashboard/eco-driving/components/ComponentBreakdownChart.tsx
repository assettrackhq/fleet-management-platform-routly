import { useTranslation } from 'react-i18next';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import {
  CHART_COLORS,
  GRID_STROKE,
  numericFormatter,
  TICK_FILL,
  TICK_FONT_SIZE,
  TOOLTIP_STYLE,
} from '@/components/charts/chartTheme';
import { ChartCard } from '@/components/ui';
import type { EcoComponents } from '@/lib/api';
import { WHOLE } from '@/lib/constants';
import { formatNumber } from '@/lib/locale';
import { COMPONENT_LABEL_KEYS, COMPONENT_ORDER } from './utils';

interface ComponentBreakdownChartProps {
  components: EcoComponents | null | undefined;
}

export function ComponentBreakdownChart({ components }: ComponentBreakdownChartProps) {
  const { t } = useTranslation();
  const data = COMPONENT_ORDER.map((key) => ({
    component: t(COMPONENT_LABEL_KEYS[key]),
    score: components?.[key] ?? 0,
    present: components?.[key] != null,
  }));

  const hasData = data.some((d) => d.present);

  if (!hasData) {
    return <ChartCard title={t('eco.breakdown')} emptyTitle={t('eco.noBreakdown')} />;
  }

  return (
    <ChartCard title={t('eco.breakdown')}>
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="75%">
          <PolarGrid stroke={GRID_STROKE} />
          <PolarAngleAxis
            dataKey="component"
            tick={{ fill: TICK_FILL, fontSize: TICK_FONT_SIZE }}
          />
          <PolarRadiusAxis domain={[0, 100]} tick={{ fill: TICK_FILL, fontSize: 10 }} />
          <Radar
            isAnimationActive={false}
            name={t('eco.subScore')}
            dataKey="score"
            stroke={CHART_COLORS[0]}
            fill={CHART_COLORS[0]}
            fillOpacity={0.4}
          />
          <Tooltip
            {...TOOLTIP_STYLE}
            formatter={numericFormatter((value) => [formatNumber(value, WHOLE), t('eco.subScore')])}
          />
        </RadarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
