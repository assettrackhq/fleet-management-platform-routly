import { renderHook } from '@testing-library/react';
import { act } from 'react';
import { describe, expect, it } from 'vitest';
import { useTripSelection } from '../useTripSelection';

/**
 * Checked rows name rows, not positions: a new filter set clears the set,
 * while loading more pages keeps it.
 */
describe('useTripSelection', () => {
  it('toggles one row at a time', () => {
    const { result } = renderHook(() => useTripSelection('q1', ['a', 'b']));

    act(() => result.current.toggleSelect('a'));
    expect([...result.current.selectedIds]).toEqual(['a']);

    act(() => result.current.toggleSelect('a'));
    expect([...result.current.selectedIds]).toEqual([]);
  });

  it('toggles the whole page', () => {
    const { result } = renderHook(() => useTripSelection('q1', ['a', 'b']));

    act(() => result.current.toggleSelectPage());
    expect([...result.current.selectedIds].sort()).toEqual(['a', 'b']);

    act(() => result.current.toggleSelectPage());
    expect([...result.current.selectedIds]).toEqual([]);
  });

  it('clears on a new query but not on more pages', () => {
    const { result, rerender } = renderHook(
      ({ key, ids }: { key: string; ids: string[] }) => useTripSelection(key, ids),
      { initialProps: { key: 'q1', ids: ['a'] } }
    );

    act(() => result.current.toggleSelect('a'));
    expect([...result.current.selectedIds]).toEqual(['a']);

    rerender({ key: 'q1', ids: ['a', 'b'] });
    expect([...result.current.selectedIds]).toEqual(['a']);

    rerender({ key: 'q2', ids: ['a', 'b'] });
    expect([...result.current.selectedIds]).toEqual([]);
  });
});
