import type { PageLayout } from '@routly/shared';
import type { LayoutItem } from 'react-grid-layout';
import type { BoardBlock } from './types';

export const BOARD_COLS = 12;
/** Small rows, so a strip of figures can be two of them and not leave a gap. */
export const BOARD_ROW_HEIGHT = 32;
/** The page's own `gap-3`, so the blocks space out the way the rest of it does. */
export const BOARD_MARGIN: [number, number] = [12, 12];

const DEFAULT_MIN_W = 3;
const DEFAULT_MIN_H = 2;

function item(block: BoardBlock, at: { x: number; y: number; w: number; h: number }): LayoutItem {
  const minW = block.minW ?? DEFAULT_MIN_W;
  const minH = block.minH ?? DEFAULT_MIN_H;
  return {
    i: block.id,
    x: Math.min(at.x, BOARD_COLS - minW),
    y: at.y,
    w: Math.min(Math.max(at.w, minW), BOARD_COLS),
    h: Math.max(at.h, minH),
    minW,
    minH,
  };
}

/** Where a block sits when nobody has moved it. */
export function defaultItem(block: BoardBlock): LayoutItem {
  const [x, y, w, h] = block.at;
  return item(block, { x, y, w, h });
}

/**
 * The blocks on the board, where this person put them.
 *
 * A block the saved layout has never heard of — one the screen gained after
 * the layout was saved — takes its default cell, and the grid's vertical
 * compaction moves whatever it lands on. A block the person hid stays off.
 */
export function resolveLayout(blocks: BoardBlock[], saved?: PageLayout | null) {
  const hidden = new Set(saved?.hidden ?? []);
  const items = blocks
    .filter((block) => !hidden.has(block.id))
    .map((block) => {
      const at = saved?.items[block.id];
      return at ? item(block, at) : defaultItem(block);
    });
  return { items, hidden: blocks.filter((block) => hidden.has(block.id)).map((b) => b.id) };
}

/** The bottom edge of the board, where a block put back goes. */
export function bottomOf(items: readonly LayoutItem[]): number {
  return items.reduce((bottom, entry) => Math.max(bottom, entry.y + entry.h), 0);
}

export function toPageLayout(items: readonly LayoutItem[], hidden: string[]): PageLayout {
  return {
    items: Object.fromEntries(
      items.map((entry) => [entry.i, { x: entry.x, y: entry.y, w: entry.w, h: entry.h }])
    ),
    hidden,
  };
}

/** Reading order, for the phone, where the blocks stack instead of sitting on the grid. */
export function readingOrder(items: readonly LayoutItem[]): LayoutItem[] {
  return [...items].sort((a, b) => a.y - b.y || a.x - b.x);
}

/** The faint cell lines drawn behind the board while it is being arranged. */
export function gridOverlayStyle(width: number): React.CSSProperties {
  const [gapX, gapY] = BOARD_MARGIN;
  const colWidth = (width - gapX * (BOARD_COLS - 1)) / BOARD_COLS;
  const line = 'color-mix(in oklab, var(--border) 45%, transparent)';
  return {
    backgroundImage: [
      `repeating-linear-gradient(to bottom, transparent 0 ${BOARD_ROW_HEIGHT}px, ${line} ${BOARD_ROW_HEIGHT}px ${BOARD_ROW_HEIGHT + gapY}px)`,
      `repeating-linear-gradient(to right, transparent 0 ${colWidth}px, ${line} ${colWidth}px ${colWidth + gapX}px)`,
    ].join(', '),
  };
}
