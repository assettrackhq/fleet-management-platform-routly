import { useNavigate } from '@tanstack/react-router';
import { useMemo } from 'react';
import type { RecordHost } from '@/components/records';

/**
 * The dashboard as a record host: a related unit opens in the Units view's
 * panel, a related driver in the Drivers view's, whichever view the chip was
 * clicked in. Trips have no panel here and open on their own page.
 *
 * `select` is the Units view's highlighted row, which the page keeps in state
 * beside `?record=`; both have to move for the row and the panel to agree.
 */
export function useDashboardRecordHost(select: (id: string) => void): RecordHost {
  const navigate = useNavigate();
  return useMemo(
    () => ({
      open: (type, id) => {
        if (type !== 'vehicle' && type !== 'driver') return false;
        if (type === 'vehicle') select(id);
        // The router's search updater is typed against the union of every
        // route's params; these are this route's.
        void navigate({
          search: ((previous: Record<string, unknown>) => ({
            ...previous,
            view: type === 'vehicle' ? 'units' : 'drivers',
            record: id,
            tab: undefined,
            vehicle: undefined,
          })) as never,
        });
        return true;
      },
    }),
    [navigate, select]
  );
}
