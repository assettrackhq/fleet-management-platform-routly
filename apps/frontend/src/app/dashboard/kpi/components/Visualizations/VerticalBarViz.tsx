import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts';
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
  truncateLabel,
} from '@/components/charts/chartTheme';
import type { ReportResponse } from '@/lib/api/types';
import { ChartWrapper } from './ChartWrapper';

interface VerticalBarVizProps {
  data: ReportResponse;
  metric: MetricKey;
}

export function VerticalBarViz({ data, metric }: VerticalBarVizProps) {
  const { t } = useTranslation();
  const def = getMetricDef(metric);

  // A day series keeps every day, oldest first, its dates read flat; anything
  // else is the twenty largest, with names slanted to fit.
  const chartData = useMemo(() => {
    if (isDaySeries(data.rows.map((r) => r.name))) {
      const points = data.rows
        .map((r) => ({ name: r.name, value: (r[metric] as number) ?? 0 }))
        .sort((a, b) => a.name.localeCompare(b.name));
      return { points, isDays: true };
    }
    const points = data.rows.slice(0, 20).map((r) => ({
      name: truncateLabel(r.name, 10),
      value: (r[metric] as number) ?? 0,
    }));
    return { points, isDays: false };
  }, [data.rows, metric]);

  return (
    <ChartWrapper isEmpty={!chartData.points.length}>
      <BarChart data={chartData.points}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
        <XAxis
          dataKey="name"
          tick={{ fill: TICK_FILL, fontSize: TICK_FONT_SIZE }}
          {...(chartData.isDays
            ? { tickFormatter: formatDayTick, minTickGap: 16 }
            : { interval: 0, angle: -30, textAnchor: 'end', height: 60 })}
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
        <Bar
          isAnimationActive={false}
          dataKey="value"
          fill={CHART_COLORS[0]}
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </ChartWrapper>
  );
}
