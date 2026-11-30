import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { BoardBlock } from '@/components/page-board';
import { BOARD_KEYS, boardKindOf, useBoardBlocks } from './boardLayouts';
import type { DrivingTabValue } from './tabs';

const TABS: DrivingTabValue[] = ['drivers', 'vehicles', 'violations', 'efficiency'];

const blocksOf = (tab: DrivingTabValue) => renderHook(() => useBoardBlocks(tab)).result.current;

function overlaps(a: BoardBlock, b: BoardBlock) {
  const [ax, ay, aw, ah] = a.at;
  const [bx, by, bw, bh] = b.at;
  return ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;
}

describe('eco-driving board layouts', () => {
  it('saves each layout under a key the preferences schema accepts', () => {
    for (const key of Object.values(BOARD_KEYS)) {
      expect(key).toMatch(/^[a-zA-Z][\w-]{0,47}$/);
    }
  });

  it('shares one ranking layout between drivers and vehicles', () => {
    expect(boardKindOf('drivers')).toBe(boardKindOf('vehicles'));
    expect(blocksOf('vehicles').find((block) => block.id === 'table')?.title).toBe(
      'Vehicle ranking'
    );
  });

  it.each(TABS)('lays the %s blocks out without overlaps or ragged rows', (tab) => {
    const blocks = blocksOf(tab);
    for (const [i, a] of blocks.entries()) {
      expect(a.at[0] + a.at[2]).toBeLessThanOrEqual(12);
      for (const b of blocks.slice(i + 1)) expect(overlaps(a, b)).toBe(false);
    }
    // Blocks that start on the same row end on it too.
    const rows = new Map<number, BoardBlock[]>();
    for (const block of blocks) rows.set(block.at[1], [...(rows.get(block.at[1]) ?? []), block]);
    for (const row of rows.values()) {
      expect(new Set(row.map((block) => block.at[3])).size).toBe(1);
      expect(row.reduce((width, block) => width + block.at[2], 0)).toBe(12);
    }
  });
});
