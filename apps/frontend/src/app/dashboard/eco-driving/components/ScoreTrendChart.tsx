import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CHART_COLORS,
  formatDayTick,
  GRID_STROKE,
  numericFormatter,
  TICK_FILL,
  TICK_FONT_SIZE,
  TOOLTIP_STYLE,
} from '@/components/charts/chartTheme';
import { ChartCard } from '@/components/ui';
import type { TripEcoRow } from '@/lib/api';
import { ONE_DECIMAL } from '@/lib/constants';
import { formatNumber } from '@/lib/locale';

interface ScoreTrendChartProps {
  trips: TripEcoRow[];
}

/** Aggregate per-trip eco scores into a daily average (0–100). */
function toDailyTrend(trips: TripEcoRow[]) {
  const byDay = new Map<string, { sum: number; count: number }>();
  for (const t of trips) {
    const day = t.endTime.slice(0, 10);
    const entry = byDay.get(day) ?? { sum: 0, count: 0 };
    entry.sum += t.ecoScore;
    entry.count += 1;
    byDay.set(day, entry);
  }
  return [...byDay.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([day, { sum, count }]) => ({
      name: day,
      score: Math.round((sum / count) * 10) / 10,
    }));
}

export function ScoreTrendChart({ trips }: ScoreTrendChartProps) {
  const { t } = useTranslation();
  const data = useMemo(() => toDailyTrend(trips), [trips]);

  if (!data.length) {
    return <ChartCard title={t('eco.trend')} emptyTitle={t('eco.noTrend')} />;
  }

  return (
    <ChartCard title={t('eco.trend')}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fill: TICK_FILL, fontSize: TICK_FONT_SIZE }}
            tickFormatter={formatDayTick}
            minTickGap={16}
          />
          <YAxis
            domain={[0, 100]}
            width={36}
            tick={{ fill: TICK_FILL, fontSize: TICK_FONT_SIZE }}
          />
          <ReferenceLine y={80} stroke={GRID_STROKE} strokeDasharray="4 4" />
          <ReferenceLine y={60} stroke={GRID_STROKE} strokeDasharray="4 4" />
          <Tooltip
            {...TOOLTIP_STYLE}
            formatter={numericFormatter((value) => [
              formatNumber(value, ONE_DECIMAL),
              t('eco.ecoScore'),
            ])}
            labelFormatter={(label) => formatDayTick(String(label))}
          />
          <Line
            isAnimationActive={false}
            type="monotone"
            dataKey="score"
            stroke={CHART_COLORS[0]}
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
