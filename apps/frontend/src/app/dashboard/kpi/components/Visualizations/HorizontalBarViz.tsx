import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';
import { getMetricDef } from '@/app/dashboard/kpi/constants';
import type { MetricKey } from '@/app/dashboard/kpi/types';
import { formatMetricValue } from '@/app/dashboard/kpi/utils';
import {
  CHART_COLORS,
  GRID_STROKE,
  numericFormatter,
  TICK_FILL,
  TICK_FONT_SIZE,
  TOOLTIP_STYLE,
  truncateLabel,
} from '@/components/charts/chartTheme';
import type { ReportResponse } from '@/lib/api/types';
import { ChartWrapper } from './ChartWrapper';

interface HorizontalBarVizProps {
  data: ReportResponse;
  metric: MetricKey;
}

export function HorizontalBarViz({ data, metric }: HorizontalBarVizProps) {
  const { t } = useTranslation();
  const def = getMetricDef(metric);

  const chartData = useMemo(() => {
    const mapped = data.rows.map((r) => ({
      name: truncateLabel(r.name),
      value: (r[metric] as number) ?? 0,
    }));
    // A ranking of who did it most: a vehicle that did not do it at all is an
    // empty row with a name, not a place in it.
    const ranked = mapped.filter((row) => row.value > 0).sort((a, b) => b.value - a.value);
    // Eight, not ten: with every name shown, ten bars in a card of the default
    // height set the names on top of each other.
    return ranked.slice(0, 8);
  }, [data.rows, metric]);

  return (
    <ChartWrapper isEmpty={!chartData.length}>
      <BarChart layout="vertical" data={chartData}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
        <XAxis type="number" tick={{ fill: TICK_FILL, fontSize: TICK_FONT_SIZE }} />
        <YAxis
          type="category"
          dataKey="name"
          width={128}
          // Every bar keeps its name; left to itself recharts dropped every
          // other one once the card was short, and the bars lost their owners.
          interval={0}
          tick={{ fill: TICK_FILL, fontSize: TICK_FONT_SIZE }}
        />
        <Tooltip
          {...TOOLTIP_STYLE}
          formatter={numericFormatter((value) => [
            formatMetricValue(value, metric),
            t(def.labelKey),
          ])}
        />
        <Bar
          isAnimationActive={false}
          dataKey="value"
          fill={CHART_COLORS[0]}
          radius={[0, 4, 4, 0]}
        />
      </BarChart>
    </ChartWrapper>
  );
}
