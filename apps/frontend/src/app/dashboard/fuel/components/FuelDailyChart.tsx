import { useTranslation } from 'react-i18next';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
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
import { Card, EmptyState } from '@/components/ui';
import type { FuelOverviewRow } from '@/lib/api';
import { UP_TO_ONE_DECIMAL } from '@/lib/constants';
import { formatNumber } from '@/lib/locale';

const TICK = { fill: TICK_FILL, fontSize: TICK_FONT_SIZE };

interface FuelDailyChartProps {
  rows: FuelOverviewRow[];
  /** Defaults to the per-day heading; a weekly series says so. */
  title?: string;
}

/**
 * Litres burnt per day as bars, efficiency as a line on its own axis.
 *
 * Two axes because the two answer different questions at different scales: a
 * day of two thousand litres and a fleet average of twenty per hundred
 * kilometres would flatten each other on one. A day that burnt more because
 * it drove more keeps a level line; a day that burnt more for the same
 * distance lifts it, and that is the one worth asking about.
 */
export function FuelDailyChart({ rows, title }: FuelDailyChartProps) {
  const { t } = useTranslation();
  const litres = t('fuel.liters');
  const efficiency = t('format.units.lPer100km');

  if (!rows.length) {
    return (
      <Card className="gap-0">
        <EmptyState title={t('fuel.noDaily')} />
      </Card>
    );
  }

  return (
    <Card className="p-6 gap-0">
      <h3 className="text-lg font-semibold text-foreground mb-4">
        {title ?? t('fuel.dailyTitle')}
      </h3>
      {/* A 16rem chart on its own; on a board, whatever height the cell gives it. */}
      <div className="min-h-0 grow basis-64">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
            <XAxis dataKey="groupKey" tick={TICK} tickFormatter={formatDayTick} minTickGap={16} />
            <YAxis yAxisId="litres" tick={TICK} width={48} />
            <YAxis yAxisId="rate" orientation="right" tick={TICK} width={36} />
            <Tooltip
              {...TOOLTIP_STYLE}
              labelFormatter={(label) => formatDayTick(String(label))}
              formatter={numericFormatter((value, name) => [
                formatNumber(value, UP_TO_ONE_DECIMAL),
                name,
              ])}
            />
            <Legend wrapperStyle={{ fontSize: TICK_FONT_SIZE }} />
            <Bar
              isAnimationActive={false}
              yAxisId="litres"
              dataKey="fuelConsumed"
              name={litres}
              fill={CHART_COLORS[0]}
              radius={[3, 3, 0, 0]}
              maxBarSize={28}
            />
            <Line
              isAnimationActive={false}
              yAxisId="rate"
              type="monotone"
              dataKey="lPer100Km"
              name={efficiency}
              stroke={CHART_COLORS[1]}
              strokeWidth={2}
              dot={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
