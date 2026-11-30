import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The per-table column preference, and the one piece of it that is easy to get
 * wrong: `tableColumns.fleet` set to `null` means "show them all", which is a
 * different answer from having no entry at all. Read with `??`, the two are
 * the same — and «Show all» on the fleet table then falls straight back to the
 * legacy `fleetColumns` arrangement, so the button appears to do nothing.
 */

const preferences = { data: undefined as unknown };
const mutate = vi.fn();

vi.mock('@/hooks/useUserPreferences', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useUserPreferences')>()),
  useUserPreferences: () => preferences,
  useUpdateUserPreferences: () => ({ mutate, isPending: false }),
}));

import { useTableColumns } from './useTableColumns';

describe('useTableColumns', () => {
  beforeEach(() => {
    mutate.mockClear();
  });

  it('takes an explicit "all" over the legacy fleet arrangement', () => {
    preferences.data = { tableColumns: { fleet: null }, fleetColumns: ['name', 'place'] };

    const { result } = renderHook(() => useTableColumns('fleet'));

    expect(result.current.columns).toEqual([]);
  });

  it('still falls back to the legacy arrangement when no entry was ever saved', () => {
    preferences.data = { tableColumns: null, fleetColumns: ['name', 'place'] };

    const { result } = renderHook(() => useTableColumns('fleet'));

    expect(result.current.columns).toEqual(['name', 'place']);
  });

  it('opens a pre-#90 fleet order with the columns that release added', () => {
    preferences.data = { tableColumns: null, fleetColumns: ['name', 'maxSpeed', 'place'] };

    const { result } = renderHook(() => useTableColumns('fleet'));

    expect(result.current.columns).toEqual(['name', 'place', 'coordinates', 'speed', 'driver']);
  });

  it('keeps the other tables when it saves one', () => {
    preferences.data = { tableColumns: { trips: ['date'] }, fleetColumns: null };

    const { result } = renderHook(() => useTableColumns('fleet'));
    result.current.setColumns(['name', 'status']);

    expect(mutate).toHaveBeenCalledWith({
      tableColumns: { trips: ['date'], fleet: ['name', 'status'] },
    });
  });
});
