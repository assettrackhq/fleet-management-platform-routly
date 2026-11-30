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
  GRID_STROKE,
  TICK_FILL,
  TICK_FONT_SIZE,
  TOOLTIP_STYLE,
} from '@/components/charts/chartTheme';
import { EmptyState, Spinner } from '@/components/ui';
import type { VehicleSeries } from '@/lib/api';
import { localizeUnit } from '@/lib/formatters';
import { formatDateTime, formatNumber } from '@/lib/locale';

const TICK = { fill: TICK_FILL, fontSize: TICK_FONT_SIZE };
const DAY_MS = 24 * 60 * 60 * 1000;

interface SeriesChartsProps {
  series: VehicleSeries['series'];
  labels: Map<string, string>;
  from: number;
  to: number;
  isLoading: boolean;
  /** A moment to mark on every line, epoch ms — the record's event. */
  markAt?: number;
}

/**
 * One line per key, stacked on the same time axis. `syncId` carries the hover
 * across them, so a spike in one can be read against the rest at that moment.
 */
export default function SeriesCharts({
  series,
  labels,
  from,
  to,
  isLoading,
  markAt,
}: SeriesChartsProps) {
  const { t } = useTranslation();
  const tick = (ms: number) =>
    formatDateTime(
      new Date(ms),
      to - from > DAY_MS
        ? { day: 'numeric', month: 'short' }
        : { hour: '2-digit', minute: '2-digit' }
    );

  if (isLoading && series.length === 0) {
    return (
      <div className="flex justify-center p-6">
        <Spinner />
      </div>
    );
  }
  if (series.every((line) => line.points.length === 0)) {
    return <EmptyState title={t('vehiclePage.data.noSeries')} />;
  }

  return (
    <div className="divide-y divide-border">
      {series.map((line, index) => {
        const name = labels.get(line.key) ?? line.key;
        const unit = line.unit ? localizeUnit(line.unit) : '';
        const data = line.points.map((point) => ({ ...point, at: Date.parse(point.timestamp) }));
        return (
          <figure key={line.key} className="px-3 py-2">
            <figcaption className="text-xs text-muted-foreground">
              {name}
              {unit ? `, ${unit}` : ''}
            </figcaption>
            <div className="h-36">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={data}
                  syncId="vehicle-series"
                  margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                  {markAt !== undefined && (
                    <ReferenceLine
                      x={markAt}
                      stroke="var(--muted-foreground)"
                      strokeDasharray="3 3"
                    />
                  )}
                  <XAxis
                    dataKey="at"
                    type="number"
                    domain={[from, to]}
                    scale="time"
                    tick={TICK}
                    tickFormatter={tick}
                    minTickGap={32}
                  />
                  <YAxis tick={TICK} width={48} tickFormatter={(v: number) => formatNumber(v)} />
                  <Tooltip
                    {...TOOLTIP_STYLE}
                    labelFormatter={(ms) =>
                      formatDateTime(new Date(Number(ms)), {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })
                    }
                    formatter={(value) => [
                      `${formatNumber(Number(value), { maximumFractionDigits: 2 })} ${unit}`,
                      name,
                    ]}
                  />
                  <Line
                    type="monotone"
                    dataKey="avg"
                    stroke={CHART_COLORS[index % CHART_COLORS.length]}
                    strokeWidth={1.5}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </figure>
        );
      })}
    </div>
  );
}
