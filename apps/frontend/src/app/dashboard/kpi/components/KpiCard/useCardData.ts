import { useQuery } from '@tanstack/react-query';
import { generateReport } from '@/lib/api/reports';
import { kpiKeys } from '@/lib/queryKeys';
import type { CardConfig } from '../../types';
import { configToRequest, resolveDateRange } from '../../utils';

export function useCardData(config: CardConfig) {
  return useQuery({
    queryKey: kpiKeys.card(
      config.id,
      config.metric,
      config.secondaryMetric,
      config.grouping,
      resolveDateRange(config),
      config.filters
    ),
    queryFn: () => generateReport(configToRequest(config)),
    staleTime: 2 * 60 * 1000,
    // The driving family names the figure `score`; the visualisations read
    // `row[metric]`, so it arrives under the metric key they asked for.
    select:
      config.metric === 'drivingScore'
        ? (data) => ({
            ...data,
            rows: data.rows.map((row) => ({
              ...row,
              drivingScore: (row as Record<string, unknown>).score ?? null,
            })),
          })
        : undefined,
  });
}
