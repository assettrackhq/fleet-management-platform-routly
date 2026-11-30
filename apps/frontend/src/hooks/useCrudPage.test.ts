// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useCrudPage } from './useCrudPage';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

interface Row {
  id: string;
}

const ROW: Row = { id: 'r1' };
const OUTCOME = { success: 'Saved', failure: 'Could not save' };

function setup() {
  return renderHook(() => useCrudPage<Row>()).result;
}

describe('useCrudPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('hands the open row to the save and closes the form once it lands', async () => {
    const page = setup();
    act(() => page.current.openEdit(ROW));
    const run = vi.fn().mockResolvedValue(undefined);

    await act(() => page.current.save(run, OUTCOME));

    expect(run).toHaveBeenCalledWith(ROW);
    expect(page.current.isFormOpen).toBe(false);
    expect(page.current.editing).toBeNull();
    expect(toast.success).toHaveBeenCalledWith('Saved');
  });

  it('keeps the form open and says what the server said when a save fails', async () => {
    const page = setup();
    act(() => page.current.openCreate());

    await act(() =>
      page.current.save(() => Promise.reject(new Error('Plate already in use')), OUTCOME)
    );

    expect(page.current.isFormOpen).toBe(true);
    expect(toast.error).toHaveBeenCalledWith('Plate already in use');
  });

  it('falls back to its own words when the failure carries none', async () => {
    const page = setup();
    await act(() => page.current.save(() => Promise.reject('offline'), OUTCOME));
    expect(toast.error).toHaveBeenCalledWith('Could not save');
  });

  it('deletes only what is waiting on confirmation', async () => {
    const page = setup();
    const run = vi.fn().mockResolvedValue(undefined);

    await act(() => page.current.confirmDelete(run, OUTCOME));
    expect(run).not.toHaveBeenCalled();

    act(() => page.current.askDelete(ROW));
    await act(() => page.current.confirmDelete(run, OUTCOME));
    expect(run).toHaveBeenCalledWith(ROW);
    expect(page.current.deleting).toBeNull();
  });
});
