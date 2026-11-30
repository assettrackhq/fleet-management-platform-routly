import { SENSOR_STAT_COLUMNS } from '@routly/shared';
import { useMemo } from 'react';
import { requestedSensorStats } from '@/components/records/detail';
import { useTableColumns } from '@/hooks';
import { TRIPS_TABLE_ID } from '../types';

const KNOWN = new Set<string>(SENSOR_STAT_COLUMNS);

/**
 * The sensor statistics a trip opened on its own asks for (#269): the ones
 * the reader keeps as logbook columns, so the full page and a pasted
 * `?record=` show what the panel opened from a row shows. Sensor columns are
 * off by default, so nobody who never picked one pays for the query.
 */
export function useTripStatKeys(): string[] {
  const { columns } = useTableColumns(TRIPS_TABLE_ID);
  // A stored key the app no longer offers would make the server refuse the request.
  return useMemo(() => requestedSensorStats(columns).filter((key) => KNOWN.has(key)), [columns]);
}
