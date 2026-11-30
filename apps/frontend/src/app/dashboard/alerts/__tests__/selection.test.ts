// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useRowSelection } from '../selection';

/**
 * The alerts list refetches every thirty seconds, and acknowledging a row moves
 * it out of the tab it was ticked in. Both of those change the rows underneath
 * a selection, which is the thing this has to survive: a count that includes a
 * row the table can no longer show is a count nobody can act on.
 */

const ROWS = ['a', 'b', 'c'];

describe('useRowSelection', () => {
  it('starts empty and ticks one at a time', () => {
    const { result } = renderHook(() => useRowSelection(ROWS));
    expect(result.current.ids).toEqual([]);

    act(() => result.current.toggle('b'));
    expect(result.current.ids).toEqual(['b']);
    expect(result.current.has('b')).toBe(true);

    act(() => result.current.toggle('b'));
    expect(result.current.ids).toEqual([]);
  });

  it('reports the rows in the table order, not the order they were ticked', () => {
    const { result } = renderHook(() => useRowSelection(ROWS));
    act(() => result.current.toggle('c'));
    act(() => result.current.toggle('a'));
    expect(result.current.ids).toEqual(['a', 'c']);
  });

  it('describes a part-ticked table as partial and a full one as all', () => {
    const { result } = renderHook(() => useRowSelection(ROWS));
    act(() => result.current.toggle('a'));
    expect(result.current.isSomeSelected).toBe(true);
    expect(result.current.isAllSelected).toBe(false);

    act(() => result.current.toggleAll());
    expect(result.current.isAllSelected).toBe(true);
    expect(result.current.isSomeSelected).toBe(false);
    expect(result.current.ids).toEqual(ROWS);
  });

  it('takes the rest when some are ticked, and clears when all are', () => {
    const { result } = renderHook(() => useRowSelection(ROWS));
    act(() => result.current.toggle('b'));
    act(() => result.current.toggleAll());
    expect(result.current.ids).toEqual(ROWS);

    act(() => result.current.toggleAll());
    expect(result.current.ids).toEqual([]);
  });

  it('forgets a row that has left the table', () => {
    // Acknowledging moves the row to another tab. Keeping it in the selection
    // would claim "3 selected" over a table showing two.
    const { result, rerender } = renderHook(({ rows }) => useRowSelection(rows), {
      initialProps: { rows: ROWS },
    });
    act(() => result.current.toggleAll());
    expect(result.current.ids).toEqual(ROWS);

    rerender({ rows: ['a', 'c'] });
    expect(result.current.ids).toEqual(['a', 'c']);
    expect(result.current.isAllSelected).toBe(true);
  });
});
