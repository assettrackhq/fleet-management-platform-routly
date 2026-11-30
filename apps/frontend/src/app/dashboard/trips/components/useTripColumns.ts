import type { TFunction } from 'i18next';
import { useMemo } from 'react';
import type { RecordColumn, RecordGroup } from '@/components/records';
import type { TripResponse } from '@/lib/api';
import type { TripColumnDeps } from '../types';
import { buildTripColumns, tripColumnGroups } from './tripColumns';

/**
 * The logbook described to the shared record table, with the row link that
 * opens the trip's full page carrying the list it was opened from.
 */
export function useTripColumns(
  t: TFunction,
  deps: TripColumnDeps
): { columns: RecordColumn<TripResponse>[]; groups: RecordGroup[] } {
  const groups = useMemo(() => tripColumnGroups(t), [t]);
  const columns = useMemo(() => buildTripColumns(t, deps), [t, deps]);
  return { columns, groups };
}
