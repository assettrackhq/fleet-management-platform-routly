import type { LayoutItem } from 'react-grid-layout';
import { GRID_COLS, GRID_MARGIN, GRID_ROW_HEIGHT, getVizSizing } from './constants';
import type { CardConfig, CardGridPosition } from './types';

/** Build a LayoutItem for a single card with saved position. */
function savedPositionItem(card: CardConfig): LayoutItem | null {
  const sizing = getVizSizing(card.vizType);
  if (!card.gridPosition) return null;
  return {
    i: card.id,
    x: card.gridPosition.x,
    y: card.gridPosition.y,
    w: Math.max(card.gridPosition.w, sizing.minColSpan),
    h: Math.max(card.gridPosition.h, sizing.minRowSpan),
    minW: sizing.minColSpan,
    minH: sizing.minRowSpan,
  };
}

/** Convert an array of CardConfigs to a Layout (row-packed). */
export function buildLayout(cards: CardConfig[]): LayoutItem[] {
  const result: LayoutItem[] = [];
  let curX = 0;
  let curY = 0;
  let rowH = 0;

  for (const card of cards) {
    const saved = savedPositionItem(card);
    if (saved) {
      result.push(saved);
      continue;
    }

    const sizing = getVizSizing(card.vizType);
    const w = card.cardWidth ?? sizing.defaultWidth;
    const h = sizing.defaultRowSpan;

    if (curX + w > GRID_COLS) {
      curX = 0;
      curY += rowH;
      rowH = 0;
    }
    result.push({
      i: card.id,
      x: curX,
      y: curY,
      w,
      h,
      minW: sizing.minColSpan,
      minH: sizing.minRowSpan,
    });
    curX += w;
    rowH = Math.max(rowH, h);
  }
  return result;
}

/** Convert Layout items to a position map. */
function layoutToPositions(layout: readonly LayoutItem[]): Map<string, CardGridPosition> {
  const map = new Map<string, CardGridPosition>();
  for (const item of layout) {
    map.set(item.i, { x: item.x, y: item.y, w: item.w, h: item.h });
  }
  return map;
}

/** Apply a layout back onto CardConfigs, persisting gridPosition. */
export function applyLayoutToCards(
  cards: CardConfig[],
  layout: readonly LayoutItem[]
): CardConfig[] {
  const positions = layoutToPositions(layout);
  return cards.map((card) => {
    const pos = positions.get(card.id);
    if (!pos) return card;
    return { ...card, cardWidth: pos.w as CardConfig['cardWidth'], gridPosition: pos };
  });
}

/** Merge new/removed cards into an existing pending layout. */
export function mergeLayout(cards: CardConfig[], pending: LayoutItem[]): LayoutItem[] {
  const cardIds = new Set(cards.map((c) => c.id));
  const existing = pending.filter((item) => cardIds.has(item.i));
  const existingIds = new Set(existing.map((item) => item.i));

  const newCards = cards.filter((card) => !existingIds.has(card.id));
  const newItems = buildLayout(newCards);

  return [...existing, ...newItems];
}

/** Build CSS background for edit-mode grid overlay. */
export function buildGridOverlayStyle(containerWidth: number): React.CSSProperties {
  const colWidth = (containerWidth - GRID_MARGIN[0] * (GRID_COLS + 1)) / GRID_COLS;
  const cellW = colWidth + GRID_MARGIN[0];
  const cellH = GRID_ROW_HEIGHT + GRID_MARGIN[1];

  return {
    backgroundImage: [
      `repeating-linear-gradient(to bottom, transparent, transparent ${GRID_ROW_HEIGHT}px, color-mix(in oklab, var(--border) 20%, transparent) ${GRID_ROW_HEIGHT}px, color-mix(in oklab, var(--border) 20%, transparent) ${cellH}px)`,
      `repeating-linear-gradient(to right, transparent, transparent ${colWidth}px, color-mix(in oklab, var(--border) 20%, transparent) ${colWidth}px, color-mix(in oklab, var(--border) 20%, transparent) ${cellW}px)`,
    ].join(', '),
    backgroundPosition: `0 0, ${GRID_MARGIN[0]}px 0`,
  };
}
