import { sortSlugsByCostDesc } from '@/components/scoring/scoreMath';
import type { DrivingSummaryRow } from '@/lib/api';

/** The driver-ranking row for trips with no driver (`driverId` NULL). */
export const UNASSIGNED_DRIVER_ID = 'unassigned';

export interface ObjectsSort {
  column: string;
  asc: boolean;
}

/** Every criterion slug present, richest peak cost first (column order). */
export function collectSlugs(rows: readonly DrivingSummaryRow[]): string[] {
  const peak = new Map<string, number>();
  for (const row of rows)
    for (const [slug, cell] of Object.entries(row.criteria))
      peak.set(slug, Math.max(peak.get(slug) ?? 0, cell.cost));
  return sortSlugsByCostDesc(
    Object.fromEntries([...peak].map(([slug, cost]) => [slug, { count: 0, amount: 0, cost }]))
  );
}

/**
 * Rows in display order. Scores and levels are the server's verbatim — a
 * criterion toggled off is a refetch with `criteria=`, never a replay of the
 * formula here. Unscored rows sink to the bottom in either direction.
 */
export function sortObjects(
  rows: readonly DrivingSummaryRow[],
  sort: ObjectsSort
): DrivingSummaryRow[] {
  const valueOf = (row: DrivingSummaryRow): number | null => {
    if (sort.column === 'score') return row.score;
    return row.criteria[sort.column]?.cost ?? null;
  };
  return [...rows].sort((a, b) => {
    const left = valueOf(a);
    const right = valueOf(b);
    if (left === null && right === null) return 0;
    if (left === null) return 1;
    if (right === null) return -1;
    return sort.asc ? left - right : right - left;
  });
}
