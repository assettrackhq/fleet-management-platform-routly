import '@routly/mocks/node';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getTrips } from '@/lib/api';
import { Route } from '@/routes/_authenticated/dashboard/trips/$id';
import { createWrapper } from '@/test/utils';
import TripDetailPage from '../page';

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
vi.mock('@/hooks/useTableColumns', () => ({
  useTableColumns: () => ({ columns: [], setColumns: vi.fn() }),
}));
vi.mock('@/hooks/useRole', () => ({
  useRole: () => ({
    role: 'MANAGER',
    isLoading: false,
    isAtLeast: () => true,
    isAdmin: false,
    isSuperAdmin: false,
  }),
}));
// Keep the real trip page/player/navigation; WebGL is outside this route test.
vi.mock('@/components/replay/PlaybackMap', () => ({ PlaybackMap: () => <div /> }));

afterEach(() => vi.restoreAllMocks());

function renderTrip(id: string, search = '') {
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
    matches: query.includes('max-width'),
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
  const root = createRootRoute();
  const authenticated = createRoute({ getParentRoute: () => root, id: '_authenticated' });
  const route = createRoute({
    getParentRoute: () => authenticated,
    path: '/dashboard/trips/$id',
    component: TripDetailPage,
    validateSearch: Route.options.validateSearch,
  });
  const history = createMemoryHistory({ initialEntries: [`/dashboard/trips/${id}${search}`] });
  const router = createRouter({
    routeTree: root.addChildren([authenticated.addChildren([route])]),
    history,
  });
  render(<RouterProvider router={router} />, { wrapper: createWrapper() });
  return { router, history };
}

describe('trip details on a phone', () => {
  it.each(['', '?tab=map'])(
    'lands on details at %s, pushes replay, and returns using browser or screen Back',
    async (search) => {
      const { data } = await getTrips({ limit: 1 });
      const { router, history } = renderTrip(data[0].id, search);
      const open = await screen.findByRole('button', { name: 'Open replay' });
      expect(screen.getByText('General')).toBeVisible();
      expect(screen.getByRole('tab', { name: 'Map' })).toHaveAttribute('aria-selected', 'true');
      expect(screen.queryByRole('slider', { name: 'Playback position' })).not.toBeInTheDocument();
      fireEvent.click(open);
      expect(await screen.findByRole('slider', { name: 'Playback position' })).toBeInTheDocument();
      expect(router.state.location.search).toMatchObject({ replay: 1, tab: 'map' });
      act(() => history.back());
      expect(await screen.findByRole('button', { name: 'Open replay' })).toBeVisible();
      expect(screen.getByText('General')).toBeVisible();
      expect(router.state.location.search.replay).toBeUndefined();
      fireEvent.click(screen.getByRole('button', { name: 'Open replay' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Back to trip details' }));
      await waitFor(() => expect(router.state.location.search.replay).toBeUndefined());
      expect(screen.getByRole('tab', { name: 'Map' })).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('button', { name: 'Open replay' })).toBeVisible();
    }
  );

  it('opens a focused deep link in replay and clears its moment when returning to details', async () => {
    const { data } = await getTrips({ limit: 1 });
    const { router } = renderTrip(data[0].id, `?t=${encodeURIComponent(data[0].startTime)}`);
    expect(await screen.findByRole('slider', { name: 'Playback position' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to trip details' }));
    expect(await screen.findByRole('button', { name: 'Open replay' })).toBeVisible();
    expect(router.state.location.search.t).toBeUndefined();
    expect(router.state.location.search.replay).toBeUndefined();
    expect(screen.getByRole('tab', { name: 'Map' })).toHaveAttribute('aria-selected', 'true');
  });
});
