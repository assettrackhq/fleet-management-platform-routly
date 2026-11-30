import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useAlertActions } from '../useAlertActions';

const bulk = vi.hoisted(() => ({ mutateAsync: vi.fn(), isPending: false }));

vi.mock('@/hooks', () => ({
  useUpdateAlertStatus: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useBulkAlertStatus: () => bulk,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe('useAlertActions', () => {
  it('keeps the selection when part of a bulk change failed', async () => {
    bulk.mutateAsync.mockResolvedValue({ done: 1, failed: 1 });
    const selection = { ids: ['a', 'b'], clear: vi.fn() };
    const { result } = renderHook(() => useAlertActions(selection));

    await act(() => result.current.changeSelected('RESOLVED'));

    expect(bulk.mutateAsync).toHaveBeenCalledWith({ ids: ['a', 'b'], status: 'RESOLVED' });
    expect(selection.clear).not.toHaveBeenCalled();
  });

  it('clears the selection once every row went through, and not before', async () => {
    const selection = { ids: ['a', 'b'], clear: vi.fn() };
    bulk.mutateAsync.mockImplementation(async () => {
      expect(selection.clear).not.toHaveBeenCalled();
      return { done: 2, failed: 0 };
    });
    const { result } = renderHook(() => useAlertActions(selection));

    await act(() => result.current.changeSelected('ACKNOWLEDGED'));

    expect(selection.clear).toHaveBeenCalledTimes(1);
  });
});
