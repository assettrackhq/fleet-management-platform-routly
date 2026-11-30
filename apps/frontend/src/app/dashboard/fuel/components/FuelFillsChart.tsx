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
  formatDayTick,
  GRID_STROKE,
  numericFormatter,
  TICK_FILL,
  TICK_FONT_SIZE,
  TOOLTIP_STYLE,
} from '@/components/charts/chartTheme';
import { Card, EmptyState } from '@/components/ui';
import type { FuelOverviewRow } from '@/lib/api';
import { formatNumber } from '@/lib/locale';

const TICK = { fill: TICK_FILL, fontSize: TICK_FONT_SIZE };

interface FuelFillsChartProps {
  rows: FuelOverviewRow[];
  /** Defaults to the per-day heading; a weekly series says so. */
  title?: string;
}

/**
 * Fills and drains per day, with the fleet's average tank level over them.
 *
 * The level is what makes the bars readable: fills cluster where it dips, and
 * a drain that is not followed by a fill shows as a step down in the line —
 * fuel that left the tank without the distance to account for it.
 */
export function FuelFillsChart({ rows, title }: FuelFillsChartProps) {
  const { t } = useTranslation();
  const hasLevel = rows.some((row) => row.avgFuelLevel !== null);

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
        {title ?? t('fuel.fillsTitle')}
      </h3>
      {/* A 16rem chart on its own; on a board, whatever height the cell gives it. */}
      <div className="min-h-0 grow basis-64">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
            <XAxis dataKey="groupKey" tick={TICK} tickFormatter={formatDayTick} minTickGap={16} />
            <YAxis yAxisId="count" allowDecimals={false} tick={TICK} width={32} />
            {hasLevel && (
              <YAxis
                yAxisId="level"
                orientation="right"
                domain={[0, 100]}
                tick={TICK}
                width={40}
                tickFormatter={(value: number) => `${value}%`}
              />
            )}
            <Tooltip
              {...TOOLTIP_STYLE}
              labelFormatter={(label) => formatDayTick(String(label))}
              formatter={numericFormatter((value, name) => [
                name === t('fuel.avgLevel') ? `${formatNumber(value)}%` : formatNumber(value),
                name,
              ])}
            />
            <Legend wrapperStyle={{ fontSize: TICK_FONT_SIZE }} />
            <Bar
              isAnimationActive={false}
              yAxisId="count"
              dataKey="fillCount"
              name={t('fuel.fills')}
              stackId="events"
              fill="var(--info)"
              maxBarSize={28}
            />
            <Bar
              isAnimationActive={false}
              yAxisId="count"
              dataKey="drainCount"
              name={t('fuel.drains')}
              stackId="events"
              fill="var(--error)"
              radius={[3, 3, 0, 0]}
              maxBarSize={28}
            />
            {hasLevel && (
              <Line
                isAnimationActive={false}
                yAxisId="level"
                type="monotone"
                dataKey="avgFuelLevel"
                name={t('fuel.avgLevel')}
                stroke="var(--success)"
                strokeWidth={2}
                dot={false}
                connectNulls
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
