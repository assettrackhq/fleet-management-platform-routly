import type { ParseKeys } from 'i18next';
import { type ReactNode, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardBlock } from '@/components/page-board';
import type { DrivingTabValue } from './tabs';

export type DrivingBoardKind = 'objects' | 'violations' | 'efficiency';

/** The key each arrangement is saved under. Stable once shipped. */
export const BOARD_KEYS: Record<DrivingBoardKind, string> = {
  objects: 'ecoDrivingObjects',
  violations: 'ecoDrivingViolations',
  efficiency: 'ecoDrivingEfficiency',
};

interface BlockSpec extends Omit<BoardBlock, 'title' | 'content'> {
  titleKey: ParseKeys;
}

/**
 * The default arrangement of each tab. Charts that share a row share a
 * height; full-width blocks hold the tables, which scroll inside their cell.
 * Ids are what a saved layout is written under, so they stay as they are.
 */
const LAYOUTS: Record<DrivingBoardKind, BlockSpec[]> = {
  objects: [
    { id: 'figures', titleKey: 'driving.figures', at: [0, 0, 12, 2], minW: 6, minH: 2 },
    { id: 'criteria', titleKey: 'driving.impact', at: [0, 2, 5, 9], minW: 3, minH: 6 },
    { id: 'daily', titleKey: 'driving.dailyLoss', at: [5, 2, 7, 9], minW: 4, minH: 6 },
    { id: 'table', titleKey: 'driving.driversRanking', at: [0, 11, 12, 14], minW: 6, minH: 6 },
  ],
  violations: [
    { id: 'map', titleKey: 'driving.mapTitle', at: [0, 0, 12, 11], minW: 6, minH: 8 },
    { id: 'table', titleKey: 'driving.violationsLog', at: [0, 11, 12, 14], minW: 6, minH: 6 },
  ],
  efficiency: [
    { id: 'figures', titleKey: 'driving.figures', at: [0, 0, 12, 2], minW: 6, minH: 2 },
    { id: 'breakdown', titleKey: 'eco.breakdown', at: [0, 2, 6, 9], minW: 4, minH: 6 },
    { id: 'trend', titleKey: 'eco.trend', at: [6, 2, 6, 9], minW: 4, minH: 6 },
    { id: 'drivers', titleKey: 'driving.driversRanking', at: [0, 11, 12, 10], minW: 6, minH: 5 },
    { id: 'vehicles', titleKey: 'driving.vehiclesRanking', at: [0, 21, 12, 10], minW: 6, minH: 5 },
  ],
};

/** Drivers and vehicles share one ranking layout: the same blocks, another subject. */
export function boardKindOf(tab: DrivingTabValue): DrivingBoardKind {
  if (tab === 'violations' || tab === 'efficiency') return tab;
  return 'objects';
}

/**
 * A tab's blocks with their titles. The page calls it without content, for
 * the header's arranging controls; the tab calls it with the content.
 */
export function useBoardBlocks(
  tab: DrivingTabValue,
  content?: Partial<Record<string, ReactNode>>
): BoardBlock[] {
  const { t } = useTranslation();
  const specs = useMemo(
    () =>
      LAYOUTS[boardKindOf(tab)].map(({ titleKey, ...spec }) => ({
        ...spec,
        // One ranking block, titled after what it ranks.
        title: t(
          tab === 'vehicles' && titleKey === 'driving.driversRanking'
            ? 'driving.vehiclesRanking'
            : titleKey
        ) as string,
        content: null as ReactNode,
      })),
    [tab, t]
  );
  if (!content) return specs;
  return specs.map((block) => ({ ...block, content: content[block.id] ?? null }));
}
