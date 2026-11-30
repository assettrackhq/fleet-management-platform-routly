import { server } from '@routly/mocks/node';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen, within } from '@testing-library/react';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';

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

// The demo backend builds its trips back from the current time, so which trip
// this reads changed by the day (#307). Freeze the date (only the date: MSW and
// React Query keep real timers) before the mocks load. The values are still
// looked up inside the section: a trip's sensor mileage is its distance, and
// the two often format to the same text.
vi.hoisted(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-20T09:00:00Z'));
});

// The logbook's saved columns, which the real hook reads behind auth.
const columnStore = vi.hoisted(() => ({ saved: [] as string[] }));
vi.mock('@/hooks/useTableColumns', () => ({
  useTableColumns: () => ({ columns: columnStore.saved, setColumns: vi.fn() }),
}));
// Driver permissions are covered by TripMetadataForm.test.tsx. These sensor
// tests do not mount AuthProvider, so supply the role as other page tests do.
vi.mock('@/hooks/useRole', () => ({
  useRole: () => ({
    role: 'MANAGER',
    isLoading: false,
    isAtLeast: () => true,
    isAdmin: false,
    isSuperAdmin: false,
  }),
}));
// The replay is a map; this page's statistics do not depend on it.
vi.mock('@/components/replay', () => ({ TrackReplay: () => null }));

import { formatSensorStat } from '@/components/records/detail/sensorStats';
import { getTrips } from '@/lib/api';
import { createWrapper } from '@/test/utils';
import TripDetailPage from './page';

const KEYS = ['fuel_consumed.delta', 'mileage.delta'];

afterAll(() => {
  vi.useRealTimers();
});

afterEach(() => {
  server.events.removeAllListeners();
  columnStore.saved = [];
});

/** The `sensorStats` of every trip detail request the page makes. */
function watchDetailParam() {
  const seen: Array<string | null> = [];
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url);
    if (/\/v1\/trips\/[^/]+$/.test(url.pathname)) seen.push(url.searchParams.get('sensorStats'));
  });
  return seen;
}

function renderAtTrip(id: string) {
  const rootRoute = createRootRoute();
  const authenticated = createRoute({ getParentRoute: () => rootRoute, id: '_authenticated' });
  const tripRoute = createRoute({
    getParentRoute: () => authenticated,
    path: '/dashboard/trips/$id',
    component: TripDetailPage,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([authenticated.addChildren([tripRoute])]),
    history: createMemoryHistory({ initialEntries: [`/dashboard/trips/${id}`] }),
  });
  return render(<RouterProvider router={router} />, { wrapper: createWrapper() });
}

/** The full trip page against the shared MSW demo backend (#269). */
describe('TripDetailPage sensor statistics', () => {
  it('shows the logbook’s sensor columns as a section, with the list’s values', async () => {
    columnStore.saved = ['vehicle', ...KEYS.map((key) => `sensor:${key}`)];
    // A pickup has no CAN fuel counter, so take a trip whose unit answers both.
    const { data } = await getTrips({ limit: 20, sensorStats: KEYS });
    const trip = data.find((row) => KEYS.every((key) => formatSensorStat(row.sensorStats?.[key])));
    if (!trip) throw new Error('no demo trip carries both sensor statistics');
    const seen = watchDetailParam();

    renderAtTrip(trip.id);

    const section = (await screen.findByText('Sensors')).closest('section');
    expect(section).not.toBeNull();
    for (const key of KEYS) {
      const text = formatSensorStat(trip.sensorStats?.[key]) as string;
      expect(await within(section as HTMLElement).findByText(text)).toBeInTheDocument();
    }
    expect(seen).toContain(KEYS.join(','));
  });

  it('asks for nothing and shows no section when the logbook has no sensor column', async () => {
    const { data } = await getTrips({ limit: 1 });
    const seen = watchDetailParam();

    renderAtTrip(data[0].id);

    expect(await screen.findByText('General')).toBeInTheDocument();
    expect(screen.queryByText('Sensors')).not.toBeInTheDocument();
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((param) => param === null)).toBe(true);
  });
});
