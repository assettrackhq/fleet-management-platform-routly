import { POLL_INTERVALS, STALE_TIMES } from '@routly/shared';

/**
 * How often each kind of server data is asked for again.
 *
 * Read from `@routly/shared`, not written out here: the values are the web
 * app's intervals, and two clients polling the same endpoints at different
 * rates make capacity impossible to reason about. `polling.test.ts` fails if
 * this ever stops being the shared table.
 *
 * `staleTime` matches the interval wherever the two are the same question:
 * data that will be refetched in a minute is not worth refetching on mount
 * thirty seconds in.
 */

export const POLL = POLL_INTERVALS;

export const STALE = STALE_TIMES;
