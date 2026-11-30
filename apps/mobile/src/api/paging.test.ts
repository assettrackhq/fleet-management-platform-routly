import { afterEach, describe, expect, it, vi } from 'vitest';
import { COLLECTION_PAGE_SIZE, fetchEveryPage } from './paging';

/**
 * The fleet screen holds every vehicle at once, so this either returns all of
 * them or the screen is wrong about the fleet — which is how it came to draw
 * 100 of 109 and label the result "All 100".
 */

/** A server holding `total` rows, handing out whatever page is asked for. */
const serverWith = (total: number) => {
  const asked: Array<{ page: number; limit: number }> = [];

  const getPage = async (page: number, limit: number) => {
    asked.push({ page, limit });
    const from = (page - 1) * limit;
    return {
      data: Array.from({ length: Math.max(0, Math.min(limit, total - from)) }, (_, i) => ({
        id: String(from + i),
      })),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  };

  return { getPage, asked };
};

afterEach(() => vi.restoreAllMocks());

describe('fetchEveryPage', () => {
  it('asks once for a collection that fits in one page', async () => {
    const { getPage, asked } = serverWith(109);
    const result = await fetchEveryPage(getPage);

    expect(result.data).toHaveLength(109);
    expect(asked).toEqual([{ page: 1, limit: COLLECTION_PAGE_SIZE }]);
  });

  it('fetches every page of a fleet larger than one, in order', async () => {
    const { getPage, asked } = serverWith(4200);
    const result = await fetchEveryPage(getPage);

    expect(result.data).toHaveLength(4200);
    expect(result.data[0]).toEqual({ id: '0' });
    expect(result.data[4199]).toEqual({ id: '4199' });
    expect(asked.map((call) => call.page)).toEqual([1, 2, 3, 4, 5]);
  });

  it('honours a page size the caller names, for an endpoint with a lower ceiling', async () => {
    const { getPage, asked } = serverWith(250);
    const result = await fetchEveryPage(getPage, 100);

    expect(result.data).toHaveLength(250);
    expect(asked.every((call) => call.limit === 100)).toBe(true);
  });

  it('has nothing to fetch beyond the first page of an empty collection', async () => {
    const { getPage, asked } = serverWith(0);
    const result = await fetchEveryPage(getPage);

    expect(result.data).toEqual([]);
    expect(asked).toHaveLength(1);
  });

  /**
   * A stale or absurd `totalPages` must not be able to hold the app in a fetch
   * loop — and when it is capped it says so, rather than quietly returning less
   * than the caller asked for.
   */
  it('stops at the backstop and complains rather than looping', async () => {
    // The complaint is development-only in production builds; the test runs
    // with the flag on.
    vi.stubGlobal('__DEV__', true);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { getPage, asked } = serverWith(10_000_000);

    await fetchEveryPage(getPage);

    expect(asked).toHaveLength(50);
    expect(warn).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
});

/**
 * A build sits in TestFlight for weeks while the server moves under it, so the
 * two disagree about the ceiling for long stretches. An app asking for a page
 * the server refuses does not degrade — it shows an empty fleet.
 */
describe('when the server will not accept the page size', () => {
  const refusing = (ceiling: number, total: number) => {
    const asked: number[] = [];
    const getPage = async (page: number, limit: number) => {
      asked.push(limit);
      if (limit > ceiling) throw { status: 400, message: 'limit too large' };
      const from = (page - 1) * limit;
      return {
        data: Array.from({ length: Math.max(0, Math.min(limit, total - from)) }, (_, i) => ({
          id: String(from + i),
        })),
        pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      };
    };
    return { getPage, asked };
  };

  it('falls back to the size every version has accepted, and still returns everything', async () => {
    const { getPage, asked } = refusing(100, 250);
    const result = await fetchEveryPage(getPage);

    expect(result.data).toHaveLength(250);
    expect(asked[0]).toBe(COLLECTION_PAGE_SIZE);
    expect(asked.slice(1)).toEqual([100, 100, 100]);
  });

  it('does not retry a failure that is not about the page size', async () => {
    const getPage = async () => {
      throw { status: 401, message: 'Missing or invalid session' };
    };

    await expect(fetchEveryPage(getPage)).rejects.toMatchObject({ status: 401 });
  });
});
