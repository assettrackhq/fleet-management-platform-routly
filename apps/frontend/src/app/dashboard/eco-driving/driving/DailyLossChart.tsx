import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatDayTick,
  GRID_STROKE,
  TICK_FILL,
  TICK_FONT_SIZE,
  TOOLTIP_STYLE,
} from '@/components/charts/chartTheme';
import {
  criterionColorVar,
  normalizeLost,
  sortSlugsByCostDesc,
} from '@/components/scoring/scoreMath';
import { ChartCard } from '@/components/ui';
import type { DrivingCriterionInfo, DrivingDay } from '@/lib/api';

interface DailyLossChartProps {
  days: DrivingDay[];
  criteria: DrivingCriterionInfo[];
}

interface DayTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: { date: string; score: number | null; lost: Record<string, number> };
  }>;
  nameBySlug: Map<string, string>;
}

/** Day score plus the four costliest criteria — the whole story in one hover. */
function DayTooltip({ active, payload, nameBySlug }: DayTooltipProps) {
  const { t } = useTranslation();
  const day = payload?.[0]?.payload;
  if (!active || !day) return null;
  const top = Object.entries(day.lost)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 4);
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground">
      <p className="text-muted-foreground">
        {t('driving.dayScore')}: {day.score !== null ? Math.round(day.score) : '—'}
      </p>
      {top.map(([slug, value]) => (
        <p key={slug} className="tabular-nums">
          {nameBySlug.get(slug) ?? slug}: {value.toFixed(1)}
        </p>
      ))}
    </div>
  );
}

/** Lost points stacked by criterion, one bar per day. */
export function DailyLossChart({ days, criteria }: DailyLossChartProps) {
  const { t } = useTranslation();
  const nameBySlug = useMemo(() => new Map(criteria.map((c) => [c.slug, c.name])), [criteria]);
  const fillBySlug = useMemo(
    () => new Map(criteria.map((c) => [c.slug, criterionColorVar(c.colorIndex)])),
    [criteria]
  );
  const slugs = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const day of days)
      for (const [slug, value] of Object.entries(day.lost))
        totals[slug] = (totals[slug] ?? 0) + value;
    return sortSlugsByCostDesc(
      Object.fromEntries(
        Object.entries(totals).map(([slug, cost]) => [slug, { count: 0, amount: 0, cost }])
      )
    );
  }, [days]);

  const data = useMemo(
    () =>
      days.map((day) => ({
        date: day.date,
        score: day.score,
        lost: day.lost,
        ...normalizeLost(day.lost),
      })),
    [days]
  );

  if (days.length === 0) {
    return <ChartCard title={t('driving.dailyLoss')} emptyTitle={t('driving.noData')} />;
  }

  return (
    <ChartCard title={t('driving.dailyLoss')}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: TICK_FILL, fontSize: TICK_FONT_SIZE }}
            tickFormatter={formatDayTick}
            minTickGap={16}
          />
          {/* Fitted to the losses, not to the 100-point scale: a day rarely
              loses more than a few points, and on 0–100 its bar was a sliver. */}
          <YAxis
            domain={[0, 'auto']}
            tickCount={5}
            width={36}
            tick={{ fill: TICK_FILL, fontSize: TICK_FONT_SIZE }}
          />
          <Tooltip {...TOOLTIP_STYLE} content={<DayTooltip nameBySlug={nameBySlug} />} />
          <Legend wrapperStyle={{ fontSize: TICK_FONT_SIZE }} />
          {slugs.map((slug) => (
            <Bar
              key={slug}
              isAnimationActive={false}
              dataKey={slug}
              name={nameBySlug.get(slug) ?? slug}
              maxBarSize={28}
              stackId="lost"
              fill={fillBySlug.get(slug) ?? 'var(--muted)'}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
