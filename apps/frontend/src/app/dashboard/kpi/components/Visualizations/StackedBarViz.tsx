import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Bar, BarChart, CartesianGrid, Legend, Tooltip, XAxis, YAxis } from 'recharts';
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

interface StackedBarVizProps {
  data: ReportResponse;
  metric: MetricKey;
  secondaryMetric?: MetricKey;
}

export function StackedBarViz({ data, metric, secondaryMetric }: StackedBarVizProps) {
  const { t } = useTranslation();
  const primaryDef = getMetricDef(metric);
  const secondaryDef = secondaryMetric ? getMetricDef(secondaryMetric) : null;

  const chartData = useMemo(() => {
    return data.rows.slice(0, 15).map((r) => ({
      name: truncateLabel(r.name, 10),
      [metric]: (r[metric] as number) ?? 0,
      ...(secondaryMetric ? { [secondaryMetric]: (r[secondaryMetric] as number) ?? 0 } : {}),
    }));
  }, [data.rows, metric, secondaryMetric]);

  return (
    <ChartWrapper isEmpty={!chartData.length}>
      <BarChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
        <XAxis dataKey="name" tick={{ fill: TICK_FILL, fontSize: TICK_FONT_SIZE }} />
        <YAxis tick={{ fill: TICK_FILL, fontSize: TICK_FONT_SIZE }} />
        <Tooltip
          {...TOOLTIP_STYLE}
          formatter={numericFormatter((value, name) => {
            const key = name as MetricKey;
            return [formatMetricValue(value, key), t(getMetricDef(key).labelKey)];
          })}
        />
        <Legend />
        <Bar
          isAnimationActive={false}
          dataKey={metric}
          name={t(primaryDef.labelKey)}
          stackId="a"
          fill={CHART_COLORS[0]}
          radius={secondaryDef ? undefined : [4, 4, 0, 0]}
        />
        {secondaryMetric && secondaryDef && (
          <Bar
            isAnimationActive={false}
            dataKey={secondaryMetric}
            name={t(secondaryDef.labelKey)}
            stackId="a"
            fill={CHART_COLORS[3]}
            radius={[4, 4, 0, 0]}
          />
        )}
      </BarChart>
    </ChartWrapper>
  );
}
