import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const detailQuery = vi.fn();

// The descriptor is the unit under test; where the detail comes from is not.
vi.mock('@/hooks', () => ({ useVehicle: () => detailQuery() }));

const { useUnitDescriptor } = await import('../unitRecord');

/** A `?record=` the current page does not hold: the panel still has to open. */
describe('useUnitDescriptor off the current page', () => {
  it('describes a record still loading, so the panel can show its skeleton', () => {
    detailQuery.mockReturnValue({ data: undefined, isLoading: true, isError: false });

    const { result } = renderHook(() => useUnitDescriptor('v-99', [], 'fleet-units~test'));

    expect(result.current.isLoading).toBe(true);
    expect(result.current.descriptor).not.toBeNull();
    expect(result.current.descriptor?.record).toEqual({
      type: 'vehicle',
      id: 'v-99',
      list: 'fleet-units~test',
    });
  });

  it('names a record that does not exist instead of rendering silence', () => {
    detailQuery.mockReturnValue({ data: undefined, isLoading: false, isError: true });

    const { result } = renderHook(() => useUnitDescriptor('nope', [], 'fleet-units~test'));

    // A pasted or stale `?record=` used to leave the panel unrendered and
    // `isLoading` stuck true: no panel, no skeleton, no error, forever.
    expect(result.current.isLoading).toBe(false);
    expect(result.current.descriptor?.title).toBe('Record not found');
  });

  it('describes nothing when nothing is asked for', () => {
    detailQuery.mockReturnValue({ data: undefined, isLoading: false, isError: false });

    const { result } = renderHook(() => useUnitDescriptor(null, [], 'fleet-units~test'));

    expect(result.current.descriptor).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it('plugs timeline and notes tabs into every descriptor shape', () => {
    detailQuery.mockReturnValue({ data: undefined, isLoading: true, isError: false });

    const pending = renderHook(() => useUnitDescriptor('v-99', [], 'fleet-units~test'));
    expect(pending.result.current.descriptor?.tabs?.map((tab) => tab.id)).toEqual([
      'timeline',
      'notes',
    ]);

    detailQuery.mockReturnValue({ data: undefined, isLoading: false, isError: true });
    const missing = renderHook(() => useUnitDescriptor('nope', [], 'fleet-units~test'));
    expect(missing.result.current.descriptor?.tabs?.map((tab) => tab.id)).toEqual([
      'timeline',
      'notes',
    ]);

    const row = {
      id: 'v1',
      name: 'Truck 021',
      status: 'moving',
      speed: 54,
      lat: -6.8,
      lng: 39.2,
    } as unknown as Parameters<typeof useUnitDescriptor>[1][number];
    const held = renderHook(() => useUnitDescriptor('v1', [row], 'fleet-units~test'));
    expect(held.result.current.descriptor?.tabs?.map((tab) => tab.id)).toEqual([
      'timeline',
      'notes',
    ]);
  });
});
