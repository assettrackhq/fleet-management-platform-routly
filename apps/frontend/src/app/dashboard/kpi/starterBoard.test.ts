import { describe, expect, it } from 'vitest';
import i18n from '@/i18n';
import { buildStarterBoard } from './starterBoard';
import { formatMetricValue, getDefaultDateRange, resolveDateRange } from './utils';

describe('buildStarterBoard', () => {
  const board = buildStarterBoard(i18n.t);

  it('fits twelve columns with no card on top of another', () => {
    const cells = new Set<string>();
    for (const card of board) {
      const { x, y, w, h } = card.gridPosition ?? { x: 0, y: 0, w: 0, h: 0 };
      expect(x + w).toBeLessThanOrEqual(12);
      for (let col = x; col < x + w; col++) {
        for (let row = y; row < y + h; row++) {
          const cell = `${col}:${row}`;
          expect(cells.has(cell), `${card.title} overlaps at ${cell}`).toBe(false);
          cells.add(cell);
        }
      }
    }
  });

  it('titles every card in words and keeps it on a rolling window', () => {
    for (const card of board) {
      expect(card.title).not.toMatch(/^kpiBuilder\./);
      expect(card.rollingDays).toBe(30);
    }
  });

  it('leaves out what a fleet without drivers or fuel sensors cannot fill', () => {
    expect(board.some((card) => card.grouping === 'byDriver')).toBe(false);
    expect(board.some((card) => card.metric.startsWith('fuel'))).toBe(false);
  });
});

describe('resolveDateRange', () => {
  it('follows the calendar when the card rolls, and keeps pinned dates when not', () => {
    const pinned = { from: '2026-01-01', to: '2026-01-31' };
    expect(resolveDateRange({ dateRange: pinned, rollingDays: 30 })).toEqual(
      getDefaultDateRange(30)
    );
    expect(resolveDateRange({ dateRange: pinned })).toEqual(pinned);
  });
});

describe('formatMetricValue', () => {
  it('reads long idle time in hours and drops the tenth from large distances', () => {
    expect(formatMetricValue(394_521, 'totalIdleDuration')).toMatch(/^6575h 21m$/);
    expect(formatMetricValue(45, 'totalIdleDuration')).toMatch(/^45 min$/);
    expect(formatMetricValue(28_094.4, 'totalDistance')).toBe('28,094 km');
    expect(formatMetricValue(12.34, 'totalDistance')).toBe('12.3 km');
  });
});
