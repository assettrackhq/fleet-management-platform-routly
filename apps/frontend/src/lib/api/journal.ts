import type { paths } from '@routly/sdk';
import { request, sdk } from './client';
import type { CursorResponse } from './types';

type JournalOperation = paths['/v1/events/journal']['get'];

type JournalPage = JournalOperation['responses'][200]['content']['application/json'];
export type JournalRow = JournalPage['data'][number];
export type JournalResponse = CursorResponse<JournalRow>;
export type JournalSource = JournalRow['source'];

/** The journal's filters as the screens hold them: lists as arrays, not comma strings. */
export interface JournalQuery {
  vehicleId?: string;
  groupId?: string;
  driverId?: string;
  types?: string[];
  sources?: JournalSource[];
  severity?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  /** True: only what is still going on. Absent means both. */
  active?: boolean;
  geofenceId?: string;
  withTrips?: boolean;
  from?: string;
  to?: string;
  limit?: number;
  /** `<sensor type>.<statistic>` keys to compute over each row (#265). */
  sensorStats?: string[];
}

const joined = (values: readonly string[] | undefined) =>
  values?.length ? values.join(',') : undefined;

/** One keyset page of activities, events and alerts across the fleet, newest first. */
export function getEventsJournal(
  query: JournalQuery & { cursor?: string } = {}
): Promise<JournalResponse> {
  const { types, sources, sensorStats, ...rest } = query;
  return request(
    sdk.GET('/v1/events/journal', {
      params: {
        query: {
          ...rest,
          types: joined(types),
          sources: joined(sources),
          sensorStats: joined(sensorStats),
        },
      },
    })
  );
}
