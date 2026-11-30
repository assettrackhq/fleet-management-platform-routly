import { useTranslation } from 'react-i18next';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { TOOLTIP_STYLE } from '@/components/charts/chartTheme';
import { criterionColorVar, criterionTextClass, topImpact } from '@/components/scoring/scoreMath';
import { ChartCard } from '@/components/ui';
import type { DrivingSummaryResponse } from '@/lib/api';
import { formatNumber } from '@/lib/locale';
import { cn } from '@/lib/utils';

const SHARE = { style: 'percent', maximumFractionDigits: 1 } as const;

interface CriteriaDonutProps {
  criteria: DrivingSummaryResponse['criteria'];
}

/** Fleet cost share per criterion: top-5 slices plus "Other". */
export function CriteriaDonut({ criteria }: CriteriaDonutProps) {
  const { t } = useTranslation();
  const { slices, otherShare } = topImpact(criteria);
  if (slices.length === 0) {
    return <ChartCard title={t('driving.impact')} emptyTitle={t('driving.noImpact')} />;
  }
  const data = [
    ...slices.map((s) => ({ name: s.name, value: s.share, colorIndex: s.colorIndex })),
    ...(otherShare > 0 ? [{ name: t('driving.other'), value: otherShare, colorIndex: -1 }] : []),
  ];

  return (
    <ChartCard title={t('driving.impact')}>
      <div className="flex h-full flex-col gap-3">
        <div className="min-h-32 flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                isAnimationActive={false}
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius="55%"
                outerRadius="85%"
              >
                {data.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={
                      entry.colorIndex < 0 ? 'var(--muted)' : criterionColorVar(entry.colorIndex)
                    }
                  />
                ))}
              </Pie>
              <Tooltip
                {...TOOLTIP_STYLE}
                formatter={(value, name) => [formatNumber(Number(value), SHARE), name]}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <ul className="space-y-1">
          {data.map((entry) => (
            <li key={entry.name} className="flex items-center gap-2 text-sm">
              <span
                className={cn(
                  'inline-block h-2.5 w-2.5 shrink-0 rounded-sm',
                  entry.colorIndex < 0
                    ? 'bg-muted'
                    : ['bg-current', criterionTextClass(entry.colorIndex)]
                )}
                aria-hidden
              />
              <span className="flex-1 truncate text-foreground">{entry.name}</span>
              <span className="tabular-nums text-muted-foreground">
                {formatNumber(entry.value, SHARE)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </ChartCard>
  );
}
