import type { paths } from '@routly/sdk';
import { request, requestEmpty, sdk } from './client';

/** What a note or timeline can belong to. Kept hand-written: the contract takes any string here. */
export type RecordType =
  | 'report-template'
  | 'event-type'
  | 'trip'
  | 'activity'
  | 'event'
  | 'fuel-event'
  | 'maintenance-record'
  | 'vehicle'
  | 'driver';

export type RecordNote =
  paths['/v1/records/{type}/{id}/notes']['get']['responses'][200]['content']['application/json']['data'][number];

export type TimelineItem =
  paths['/v1/records/{type}/{id}/timeline']['get']['responses'][200]['content']['application/json']['data'][number];

export type RecordNeighbours =
  paths['/v1/trips/{id}/neighbours']['get']['responses'][200]['content']['application/json'];

/**
 * Where a vehicle or trip sits in a list: the ids either side, its place and
 * the total. `list` is the list's own query (see `recordListQuery`), passed
 * through as the table wrote it; the server validates every field of it.
 */
export async function getRecordNeighbours(
  type: 'vehicle' | 'trip',
  id: string,
  list: string
): Promise<RecordNeighbours> {
  // A query string, not the route's typed query: the fields are the list's,
  // written by a table and read back here unchanged.
  const query = Object.fromEntries(new URLSearchParams(list)) as never;
  return type === 'trip'
    ? request(sdk.GET('/v1/trips/{id}/neighbours', { params: { path: { id }, query } }))
    : request(sdk.GET('/v1/vehicles/{id}/neighbours', { params: { path: { id }, query } }));
}

export type TimelineKind = NonNullable<
  paths['/v1/records/{type}/{id}/timeline']['get']['parameters']['query']
>['kind'];

/**
 * Notes pinned to a record: a trip, activity, event, fuel event, maintenance
 * record, vehicle or driver. Oldest first — a notes thread reads top-down.
 */
export async function getRecordNotes(type: RecordType, id: string): Promise<RecordNote[]> {
  const response = await request(
    sdk.GET('/v1/records/{type}/{id}/notes', { params: { path: { type, id } } })
  );
  return response.data;
}

export async function createRecordNote(
  type: RecordType,
  id: string,
  body: string
): Promise<RecordNote> {
  return request(
    sdk.POST('/v1/records/{type}/{id}/notes', { params: { path: { type, id } }, body: { body } })
  );
}

export async function updateRecordNote(
  type: RecordType,
  id: string,
  noteId: string,
  body: string
): Promise<RecordNote> {
  return request(
    sdk.PATCH('/v1/records/{type}/{id}/notes/{noteId}', {
      params: { path: { type, id, noteId } },
      body: { body },
    })
  );
}

export async function deleteRecordNote(
  type: RecordType,
  id: string,
  noteId: string
): Promise<void> {
  return requestEmpty(
    sdk.DELETE('/v1/records/{type}/{id}/notes/{noteId}', {
      params: { path: { type, id, noteId } },
    })
  );
}

export interface TimelinePage {
  data: TimelineItem[];
  nextCursor: string | null;
}

/** One record's history, newest first: creation, changes, notes, moments. */
export async function getRecordTimeline(
  type: RecordType,
  id: string,
  options: { cursor?: string; limit?: number; kind?: TimelineKind } = {}
): Promise<TimelinePage> {
  return request(
    sdk.GET('/v1/records/{type}/{id}/timeline', {
      params: {
        path: { type, id },
        query: { cursor: options.cursor, limit: options.limit, kind: options.kind },
      },
    })
  );
}
