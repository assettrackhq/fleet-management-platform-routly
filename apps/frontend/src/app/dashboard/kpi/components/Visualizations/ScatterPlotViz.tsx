import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { CartesianGrid, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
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
} from '@/components/charts/chartTheme';
import type { ReportResponse } from '@/lib/api/types';
import { ChartWrapper } from './ChartWrapper';

interface ScatterPlotVizProps {
  data: ReportResponse;
  metric: MetricKey;
  secondaryMetric?: MetricKey;
}

export function ScatterPlotViz({ data, metric, secondaryMetric }: ScatterPlotVizProps) {
  const { t } = useTranslation();
  const xDef = getMetricDef(metric);
  const yDef = secondaryMetric ? getMetricDef(secondaryMetric) : xDef;
  const yKey = secondaryMetric ?? metric;

  const chartData = useMemo(() => {
    return data.rows.map((r) => ({
      x: (r[metric] as number) ?? 0,
      y: (r[yKey] as number) ?? 0,
      name: r.name,
    }));
  }, [data.rows, metric, yKey]);

  return (
    <ChartWrapper isEmpty={!chartData.length}>
      <ScatterChart>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
        <XAxis
          type="number"
          dataKey="x"
          name={t(xDef.labelKey)}
          tick={{ fill: TICK_FILL, fontSize: TICK_FONT_SIZE }}
        />
        <YAxis
          type="number"
          dataKey="y"
          name={t(yDef.labelKey)}
          tick={{ fill: TICK_FILL, fontSize: TICK_FONT_SIZE }}
        />
        <Tooltip
          {...TOOLTIP_STYLE}
          formatter={numericFormatter((value, name) => {
            const key = name === 'x' ? metric : yKey;
            return [formatMetricValue(value, key), t(getMetricDef(key).labelKey)];
          })}
          labelFormatter={(_, payload) =>
            (payload?.[0]?.payload as { name?: string } | undefined)?.name ?? ''
          }
        />
        <Scatter isAnimationActive={false} data={chartData} fill={CHART_COLORS[4]} />
      </ScatterChart>
    </ChartWrapper>
  );
}
