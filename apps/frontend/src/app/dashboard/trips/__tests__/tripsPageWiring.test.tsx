import { server } from '@routly/mocks/node';
import { act, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// A browser resolves `/api/...` against the page; Node's Request refuses a
// relative URL. Same patch as lib/api/__tests__/records.test.ts.
vi.hoisted(() => {
  const NodeRequest = globalThis.Request;
  globalThis.Request = class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(
        typeof input === 'string' && input.startsWith('/')
          ? new URL(input, 'http://localhost')
          : input,
        init
      );
    }
  } as typeof Request;
});

// The saved column preference, which the real hook reads behind auth.
const columnStore = vi.hoisted(() => ({ saved: [] as string[] }));
vi.mock('@/hooks/useTableColumns', () => ({
  useTableColumns: () => ({ columns: columnStore.saved, setColumns: vi.fn() }),
}));

import { renderWithRouter } from '@/test/renderWithRouter';
import { useTripsPage } from '../useTripsPage';

type Page = ReturnType<typeof useTripsPage>;

afterEach(() => {
  server.events.removeAllListeners();
  columnStore.saved = [];
});

/** The `withDrivingScore` of every trips list request the page makes. */
function watchScoreParam() {
  const seen: Array<string | null> = [];
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url);
    if (url.pathname.endsWith('/v1/trips')) seen.push(url.searchParams.get('withDrivingScore'));
  });
  return seen;
}

/** One holder per mount, so a stale value from an earlier case cannot answer. */
function probeFor(holder: { page?: Page }) {
  return function Probe() {
    holder.page = useTripsPage();
    return null;
  };
}

/** The page under a throwaway router, served by the real mock handlers. */
async function mountPage(url = '/') {
  const holder: { page?: Page } = {};
  const Probe = probeFor(holder);
  renderWithRouter(<Probe />, url);
  await waitFor(() => expect(holder.page?.trips.length ?? 0).toBeGreaterThan(0));
  return () => holder.page as Page;
}

/**
 * What the page hands the table, rather than what a column test hands the
 * builder. `tripColumns.test.ts` supplies a list key of its own, so it cannot
 * see a page passing a placeholder — and a page did, which left every row
 * linking to `?list=` and the full page with no previous or next.
 */
describe('trips page wiring', () => {
  it('carries the list query the full page asks its neighbours with', async () => {
    const page = await mountPage();

    const { listKey, columnDeps } = page();
    expect(columnDeps.listKey).toBe(listKey);
    // The list's order travels; its paging does not.
    const query = new URLSearchParams(columnDeps.listKey);
    expect(query.get('sort')).toBe('startTime');
    expect(query.get('dir')).toBe('desc');
    expect(query.has('limit')).toBe(false);
  });

  it('keeps a selection when the reader re-sorts', async () => {
    const page = await mountPage();
    const first = page().trips[0]?.id as string;

    await act(async () => page().toggleSelect(first));
    expect([...page().selectedIds]).toEqual([first]);

    // Another order over the same filtered rows: the checked row is still the
    // row the reader picked, so the selection has no reason to go.
    await act(async () => page().setSort({ field: 'distance', direction: 'asc' }));
    await waitFor(() => expect(page().sort.field).toBe('distance'));
    expect([...page().selectedIds]).toEqual([first]);
  });

  it('drops a selection when the filters change the rows', async () => {
    const page = await mountPage();
    const first = page().trips[0]?.id as string;

    await act(async () => page().toggleSelect(first));
    expect([...page().selectedIds]).toEqual([first]);

    // Another vehicle is another list of rows, and a row checked outside it
    // would classify a stranger.
    await act(async () => page().setFilters({ ...page().filters, vehicleIds: ['v-elsewhere'] }));
    await waitFor(() => expect(page().selectedIds.size).toBe(0));
  });

  it('exports the columns the reader keeps, in their order, sorted as shown', async () => {
    columnStore.saved = ['vehicle', 'startTime', 'distance'];
    const page = await mountPage();

    await act(async () => page().setSort({ field: 'distance', direction: 'asc' }));
    await waitFor(() => expect(page().exportView.sort).toBe('distance'));
    expect(page().exportView.dir).toBe('asc');
    expect(page().exportView.columns).toEqual(['vehicle', 'startTime', 'distance']);
  });

  // Scoring costs the server a pass per page, and Score is off by default.
  it('asks for the score only while the Score column is visible', async () => {
    const hidden = watchScoreParam();
    await mountPage();
    expect(hidden.length).toBeGreaterThan(0);
    expect(hidden.every((value) => value === null)).toBe(true);
    server.events.removeAllListeners();

    columnStore.saved = ['startTime', 'distance', 'score'];
    const shown = watchScoreParam();
    await mountPage();
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every((value) => value === 'true')).toBe(true);
  });
});
