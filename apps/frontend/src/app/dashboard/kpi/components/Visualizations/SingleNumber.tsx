import type { ReportResponse } from '@/lib/api/types';
import type { MetricKey } from '../../types';
import { formatMetricValue } from '../../utils';

interface SingleNumberProps {
  data: ReportResponse;
  metric: MetricKey;
  grouping: string;
  /** What the figure covers. The card title already names the metric. */
  period: string;
}

export function SingleNumber({ data, metric, grouping, period }: SingleNumberProps) {
  let value: number;

  if (grouping === 'none' && data.totals) {
    value = data.totals[metric] ?? 0;
  } else if (data.rows.length > 0) {
    const sum = data.rows.reduce((acc, row) => acc + ((row[metric] as number) ?? 0), 0);
    value = sum;
  } else {
    value = 0;
  }

  return (
    // Set the way a `StatTile` sets a figure — left, under the title, the
    // qualifier last — so a dashboard number and a fleet-strip number read as
    // the same thing.
    <div className="flex h-full flex-col justify-end">
      <p className="truncate text-2xl leading-none font-semibold tabular-nums text-foreground sm:text-3xl">
        {formatMetricValue(value, metric)}
      </p>
      <p className="mt-1.5 truncate text-xs text-muted-foreground">{period}</p>
    </div>
  );
}
