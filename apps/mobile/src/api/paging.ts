import type { PaginatedResponse } from '@/types';

/**
 * The largest page a feed will hand out — events, fuel, anything read by
 * scrolling.
 *
 * Every list endpoint validates `limit` against its own ceiling and answers 400
 * above it, so asking for more is not a bigger page but no page at all. Two
 * screens asked for 200 and worked only against the mocks, which validate
 * nothing.
 */
const MAX_PAGE_SIZE = 100;

/**
 * The largest page for a collection a screen holds all of — the fleet, the
 * roster, the zones, the groups.
 *
 * Matches `COLLECTION_MAX_LIMIT` on the backend. Raising it is what makes a
 * large fleet arrive in one request instead of ten: the server fetches
 * positions and stats in bulk per request, so the cost is per request rather
 * than per row.
 *
 * These live here rather than beside the API client because a page size is a
 * fact about the endpoints, not about the session — and importing it from the
 * client dragged Better Auth and the device keychain in behind it, which is
 * also why this module could not be tested.
 */
export const COLLECTION_PAGE_SIZE = 1000;

/**
 * Every page of a list, for a screen that holds all of it.
 *
 * The fleet screen draws every vehicle on the map and does its filtering and
 * its status counts in memory. For a screen like that a page is not a smaller
 * answer but a wrong one: asking for one page of 100 against 109 vehicles left
 * nine off the map and reported the fleet as "All 100". The roster beside it
 * works the same way and would have done the same thing at 101 drivers.
 *
 * Use it only where the screen genuinely needs the whole list. Anything that
 * scrolls should page as it scrolls instead.
 *
 * A thousand at a time, and then as many more as the total says are there. The
 * page is large because the cost is on the server's side and it is not linear:
 * the positions and the day's stats are fetched in bulk per request, so ten
 * pages of a hundred pay for ten pairs of ClickHouse scans and one page of a
 * thousand pays for one. Most fleets arrive in a single request.
 */

/**
 * A backstop against a `totalPages` that is wrong — a server that answered with
 * a stale or absurd total should not be able to hold the app in a fetch loop.
 * It is far above any fleet: at a thousand a page this is fifty thousand rows,
 * which no phone should be holding in the first place. Reaching it is a bug
 * worth seeing, so it says so rather than quietly returning less.
 */
const MAX_REQUESTS = 50;

/**
 * Whether a request failed because the server would not accept the page size.
 *
 * A build lives in TestFlight for weeks and the server moves under it, so the
 * two do not agree about the ceiling for long stretches — and an app asking for
 * a page the server rejects does not degrade, it shows an empty fleet. Falling
 * back to the size every version has always accepted turns that into a slower
 * load. Only a validation refusal is retried: a 401 or a 500 means something
 * else and asking again in a smaller voice will not help.
 */
const isPageTooLarge = (error: unknown) =>
  typeof error === 'object' && error !== null && (error as { status?: number }).status === 400;

export async function fetchEveryPage<T>(
  getPage: (page: number, limit: number) => Promise<PaginatedResponse<T>>,
  pageSize: number = COLLECTION_PAGE_SIZE
): Promise<PaginatedResponse<T>> {
  let size = pageSize;
  let first: PaginatedResponse<T>;

  try {
    first = await getPage(1, size);
  } catch (error) {
    if (!isPageTooLarge(error) || size <= MAX_PAGE_SIZE) throw error;
    size = MAX_PAGE_SIZE;
    first = await getPage(1, size);
  }

  const total = first.pagination.totalPages;
  if (total <= 1) return first;

  if (total > MAX_REQUESTS) {
    // Loud in development, silent in production: a truncated collection is a
    // bug worth seeing while building, and noise worth sparing a reader from
    // once shipped.
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.warn(
        `[paging] ${total} pages of ${size} reported; fetching the first ${MAX_REQUESTS}. ` +
          'A collection this large needs paging as it scrolls, not all of it at once.'
      );
    }
  }

  const wanted = Math.min(total, MAX_REQUESTS);
  const rest = await Promise.all(
    Array.from({ length: wanted - 1 }, (_, index) => getPage(index + 2, size))
  );

  return {
    data: [...first.data, ...rest.flatMap((page) => page.data)],
    pagination: first.pagination,
  };
}
