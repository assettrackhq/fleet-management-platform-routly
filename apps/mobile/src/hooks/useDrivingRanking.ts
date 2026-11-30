import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { DrivingSummaryRow } from '@/types';

/** Drivers or vehicles, as the API's grouping is called. */
export type Ranking = 'drivers' | 'vehicles';

export const byFor = (ranking: Ranking): 'driver' | 'vehicle' =>
  ranking === 'drivers' ? 'driver' : 'vehicle';

/** Worst first, with the unscored last — they are not the problem. */
function byWorstFirst(a: { score: number | null }, b: { score: number | null }) {
  if (a.score === null) return 1;
  if (b.score === null) return -1;
  return a.score - b.score;
}

/** The ranking rows of the Driving screen, worst first, each with where a tap on it goes. */
export function useDrivingRankingRows(
  data: { rows?: ReadonlyArray<DrivingSummaryRow> } | undefined,
  ranking: Ranking
) {
  const { t } = useTranslation();
  return useMemo(() => {
    const entries: ReadonlyArray<DrivingSummaryRow> = [...(data?.rows ?? [])].sort(byWorstFirst);
    return entries.map((entry) => {
      const detail = `${t('common.trip', { count: entry.trips })} · ${t('driving.violationsCount', {
        count: entry.violations,
      })}`;
      if (ranking === 'drivers') {
        return {
          id: entry.id,
          label: entry.id === 'unassigned' ? t('driver.unassigned') : (entry.name ?? entry.id),
          detail,
          score: entry.score,
          level: entry.level,
          href: entry.id === 'unassigned' ? undefined : (`/live/driver/${entry.id}` as const),
        };
      }
      return {
        id: entry.id,
        label: entry.name ?? t('vehicle.unnamed'),
        detail,
        score: entry.score,
        level: entry.level,
        href: `/live/vehicle/${entry.id}` as const,
      };
    });
  }, [ranking, data, t]);
}
