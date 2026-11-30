import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';
import { getMetricDef } from '@/app/dashboard/kpi/constants';
import type { MetricKey } from '@/app/dashboard/kpi/types';
import { formatMetricValue } from '@/app/dashboard/kpi/utils';
import {
  CHART_COLORS,
  formatDayTick,
  GRID_STROKE,
  isDaySeries,
  numericFormatter,
  TICK_FILL,
  TICK_FONT_SIZE,
  TOOLTIP_STYLE,
} from '@/components/charts/chartTheme';
import type { ReportResponse } from '@/lib/api/types';
import { ChartWrapper } from './ChartWrapper';

interface SparklineVizProps {
  data: ReportResponse;
  metric: MetricKey;
}

export function SparklineViz({ data, metric }: SparklineVizProps) {
  const { t } = useTranslation();
  const def = getMetricDef(metric);

  const chartData = useMemo(() => {
    const mapped = data.rows.map((r) => ({
      name: r.name,
      value: (r[metric] as number) ?? 0,
    }));
    const isDays = isDaySeries(mapped.map((point) => point.name));
    if (isDays) mapped.sort((a, b) => a.name.localeCompare(b.name));
    return { points: mapped, isDays };
  }, [data.rows, metric]);

  return (
    <ChartWrapper isEmpty={!chartData.points.length}>
      <AreaChart data={chartData.points}>
        <defs>
          <linearGradient id={`gradient-${metric}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={CHART_COLORS[2]} stopOpacity={0.3} />
            <stop offset="95%" stopColor={CHART_COLORS[2]} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
        <XAxis
          dataKey="name"
          tick={{ fill: TICK_FILL, fontSize: TICK_FONT_SIZE }}
          tickFormatter={chartData.isDays ? formatDayTick : undefined}
          minTickGap={16}
        />
        <YAxis tick={{ fill: TICK_FILL, fontSize: TICK_FONT_SIZE }} />
        <Tooltip
          {...TOOLTIP_STYLE}
          labelFormatter={(label) => (chartData.isDays ? formatDayTick(String(label)) : label)}
          formatter={numericFormatter((value) => [
            formatMetricValue(value, metric),
            t(def.labelKey),
          ])}
        />
        <Area
          isAnimationActive={false}
          type="monotone"
          dataKey="value"
          stroke={CHART_COLORS[2]}
          strokeWidth={2}
          fill={`url(#gradient-${metric})`}
        />
      </AreaChart>
    </ChartWrapper>
  );
}
