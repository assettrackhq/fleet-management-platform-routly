import { describe, expect, it } from 'vitest';
import { bottomOf, readingOrder, resolveLayout, toPageLayout } from './layout';
import type { BoardBlock } from './types';

const block = (id: string, at: BoardBlock['at'], extra: Partial<BoardBlock> = {}): BoardBlock => ({
  id,
  title: id,
  content: null,
  at,
  ...extra,
});

const BLOCKS = [
  block('figures', [0, 0, 12, 2]),
  block('daily', [0, 2, 6, 9], { minW: 4, minH: 6 }),
  block('events', [6, 2, 6, 9]),
];

describe('resolveLayout', () => {
  it('lays out the defaults when nothing was saved', () => {
    const { items, hidden } = resolveLayout(BLOCKS, null);
    expect(items.map((item) => [item.i, item.x, item.y, item.w, item.h])).toEqual([
      ['figures', 0, 0, 12, 2],
      ['daily', 0, 2, 6, 9],
      ['events', 6, 2, 6, 9],
    ]);
    expect(hidden).toEqual([]);
  });

  it('keeps saved cells and hidden blocks, and gives a block added since its default', () => {
    const saved = {
      items: { figures: { x: 0, y: 9, w: 12, h: 2 }, daily: { x: 6, y: 0, w: 6, h: 9 } },
      hidden: ['events'],
    };
    const withNew = [...BLOCKS, block('table', [0, 11, 12, 12])];
    const { items, hidden } = resolveLayout(withNew, saved);
    expect(items.find((item) => item.i === 'daily')).toMatchObject({ x: 6, y: 0 });
    expect(items.find((item) => item.i === 'table')).toMatchObject({ x: 0, y: 11, w: 12 });
    expect(items.some((item) => item.i === 'events')).toBe(false);
    expect(hidden).toEqual(['events']);
  });

  it('holds a saved cell to the block minimum and inside the grid', () => {
    const saved = { items: { daily: { x: 11, y: 0, w: 1, h: 1 } }, hidden: [] };
    const daily = resolveLayout(BLOCKS, saved).items.find((item) => item.i === 'daily');
    expect(daily).toMatchObject({ x: 8, w: 4, h: 6 });
  });

  it('forgets a hidden id the screen no longer has', () => {
    expect(resolveLayout(BLOCKS, { items: {}, hidden: ['gone'] }).hidden).toEqual([]);
  });
});

describe('toPageLayout and helpers', () => {
  it('round-trips through what the server stores', () => {
    const { items } = resolveLayout(BLOCKS, null);
    const stored = toPageLayout(items, ['x']);
    expect(stored.items.daily).toEqual({ x: 0, y: 2, w: 6, h: 9 });
    expect(stored.hidden).toEqual(['x']);
    expect(bottomOf(items)).toBe(11);
  });

  it('reads the grid top to bottom, left to right', () => {
    const { items } = resolveLayout(BLOCKS, {
      items: { events: { x: 0, y: 0, w: 6, h: 2 }, figures: { x: 6, y: 0, w: 6, h: 2 } },
      hidden: [],
    });
    expect(readingOrder(items).map((item) => item.i)).toEqual(['events', 'figures', 'daily']);
  });
});
