// The demo backend this screen fetches from; see vitest.setup.ts.
import { server } from '@routly/mocks/node';
import { screen, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LiveVehicle, VehicleDetailSdkResponse, VehicleResponse } from '@/lib/api';
import { formatDuration } from '@/lib/formatters';
import { renderWithRouter } from '@/test/renderWithRouter';
import { StatusLine } from '../header/StatusLine';
import { VehicleHeader } from '../header/VehicleHeader';
import { VehicleView } from '../VehicleView';

// The board reads this person's saved layout through `useUserPreferences`,
// which asks `useAuth` whether anyone is signed in. The real provider is a
// sign-in flow; MSW answers the preferences request behind it.
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    isAuthenticated: true,
    isLoading: false,
    login: async () => {},
    logout: async () => {},
    getAccessToken: async () => '',
  }),
}));

// The role gate is not what this file is about, and the real hook wants an
// AuthProvider. MANAGER, so the full set of actions renders beside Customize.
vi.mock('@/hooks/useRole', () => ({
  useRole: () => ({
    role: 'MANAGER',
    isLoading: false,
    isAtLeast: () => true,
    isAdmin: false,
    isSuperAdmin: false,
  }),
}));

// The lazy MapLibre map wants a ThemeProvider and a WebGL canvas. Whether its
// chunk lands before the assertions is a race, and when it wins it throws the
// page into the error boundary. Its fleet-map link lives in `NowMap`.
vi.mock('../now/MiniMap', () => ({ default: () => null }));

const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

const truck = {
  id: 'v1',
  name: 'Volvo FH',
  plateNumber: 'WX 1234A',
  assetClass: 'POWERED',
  driver: null,
} as unknown as VehicleResponse;

const live = (over: Partial<LiveVehicle>): LiveVehicle =>
  ({
    id: 'v1',
    status: 'moving',
    assetClass: 'POWERED',
    lastSeen: ago(30_000),
    sensors: { speed: 54 },
    place: { label: 'Marszałkowska 10' },
    driver: { id: 'd1', name: 'Jan Kowalski' },
    ...over,
  }) as unknown as LiveVehicle;

// "reported 30s ago" is read against the clock at render time; a slow render
// must not age it. Only `Date` is frozen, so the async queries still poll.
const NOW = new Date('2026-10-12T10:00:00.000Z');
const freezeClock = () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());
};

describe('VehicleHeader', () => {
  freezeClock();

  it('reads name, plate, class, status and the status line', async () => {
    renderWithRouter(
      <VehicleHeader vehicle={truck} live={live({})} since={new Date(Date.now() - 25 * 60_000)} />
    );
    expect(await screen.findByRole('heading', { name: 'Volvo FH' })).toBeInTheDocument();
    expect(screen.getByText('WX 1234A')).toBeInTheDocument();
    expect(screen.getByText('Powered')).toBeInTheDocument();
    expect(screen.getByText(formatDuration(25 * 60))).toBeInTheDocument();
    expect(screen.getByText('Marszałkowska 10')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Jan Kowalski/ })).toHaveAttribute(
      'href',
      '/dashboard/drivers/d1'
    );
    expect(screen.getByText('reported 30s ago')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument();
  });
});

describe('the header actions', () => {
  /** Every link on the page that goes to the fleet map, inside `scope`. */
  const fleetMapLinks = (scope: HTMLElement) =>
    within(scope)
      .queryAllByRole('link')
      .filter((link) => link.getAttribute('href')?.includes('view=map'));

  // The board controls read `useIsCompact`, and the suite's global `matchMedia`
  // stub matches nothing — so this is the desktop rendering, where they show.
  it('holds Customize and leaves the fleet map to the mini-map', async () => {
    renderWithRouter(
      <VehicleView vehicle={truck as unknown as VehicleDetailSdkResponse} isFetching={false} />
    );

    const header = await screen.findByRole('banner');
    expect(within(header).getByRole('button', { name: 'Customize' })).toBeInTheDocument();
    expect(fleetMapLinks(header)).toHaveLength(0);
    // The mini-map's own "On fleet map" is the single route there.
    expect(fleetMapLinks(document.body)).toHaveLength(1);
  });

  it('walks the units list the reader came from, and nothing without one', async () => {
    // The server places the unit in the list the link carries.
    const asked: string[] = [];
    server.use(
      http.get('*/v1/vehicles/:id/neighbours', ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json({ previousId: 'v0', nextId: 'v2', position: 2, total: 3 });
      })
    );
    const key = 'dir=asc&sort=name';
    const { unmount } = renderWithRouter(
      <VehicleView vehicle={truck as unknown as VehicleDetailSdkResponse} isFetching={false} />,
      `/?list=${encodeURIComponent(key)}`
    );

    expect(await screen.findByText('2 of 3')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute(
      'href',
      `/dashboard/vehicles/v0?list=${encodeURIComponent(key)}`
    );
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
      'href',
      `/dashboard/vehicles/v2?list=${encodeURIComponent(key)}`
    );
    expect(asked).toEqual(['?dir=asc&sort=name']);
    unmount();

    renderWithRouter(
      <VehicleView vehicle={truck as unknown as VehicleDetailSdkResponse} isFetching={false} />
    );
    await screen.findByRole('banner');
    expect(screen.queryByText('2 of 3')).toBeNull();
  });
});

describe('StatusLine', () => {
  freezeClock();
  // Against the frozen clock, not the real one at collection time.
  const lastSeen = new Date(NOW.getTime() - 120_000).toISOString();
  const base = { place: null, driver: null, lastSeen, towed: false };

  it('gives the speed only while moving', async () => {
    const { unmount } = renderWithRouter(<StatusLine {...base} status="moving" speed={54} />);
    expect(await screen.findByText(/54/)).toBeInTheDocument();
    unmount();
    renderWithRouter(<StatusLine {...base} status="parked" speed={0} />);
    await screen.findByText('reported 2 min ago');
    expect(screen.queryByText(/km\/h/)).not.toBeInTheDocument();
  });

  it('says a powered vehicle has no driver, and a trailer nothing', async () => {
    const { unmount } = renderWithRouter(<StatusLine {...base} status="parked" speed={null} />);
    expect(await screen.findByText('no driver')).toBeInTheDocument();
    unmount();
    renderWithRouter(<StatusLine {...base} towed status="parked" speed={null} />);
    await screen.findByText('reported 2 min ago');
    expect(screen.queryByText('no driver')).not.toBeInTheDocument();
  });

  it('says so when the tracker never reported', async () => {
    renderWithRouter(<StatusLine {...base} lastSeen={null} status="offline" speed={null} />);
    expect(await screen.findByText('has not reported yet')).toBeInTheDocument();
  });
});
