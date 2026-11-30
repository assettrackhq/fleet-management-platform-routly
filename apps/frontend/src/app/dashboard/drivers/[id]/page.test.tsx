import { server } from '@routly/mocks/node';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createWrapper } from '@/test/utils';
import DriverDetailPage from './page';

afterEach(() => {
  server.resetHandlers();
  server.events.removeAllListeners();
});

function renderAtDriver(id: string) {
  const rootRoute = createRootRoute();
  const driverRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/dashboard/drivers/$id',
    component: DriverDetailPage,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([driverRoute]),
    history: createMemoryHistory({ initialEntries: [`/dashboard/drivers/${id}`] }),
  });
  return render(<RouterProvider router={router} />, { wrapper: createWrapper() });
}

/** The driver card against the shared MSW demo backend. */
describe('DriverDetailPage', () => {
  it('shows the score, weekly trend and recent violations', async () => {
    renderAtDriver('driver-1');
    expect(await screen.findByText('Score')).toBeInTheDocument();
    expect(await screen.findByText('Weekly trend')).toBeInTheDocument();
    expect(await screen.findByText('Recent violations')).toBeInTheDocument();
  });

  it('shows the licence expiry on the driver card', async () => {
    renderAtDriver('driver-1');
    // The fixture licence runs years out: a quiet date, no warning badge.
    expect(await screen.findByText('Licence expiry date')).toBeInTheDocument();
    expect(screen.queryByText('Expired')).not.toBeInTheDocument();
  });

  it('scores each week on the server, over local Monday-to-Sunday days', async () => {
    const weeks: Array<{ from: string; to: string }> = [];
    server.events.on('request:start', ({ request }) => {
      const url = new URL(request.url);
      if (url.pathname.endsWith('/driving/summary') && url.searchParams.get('by') === 'driver') {
        weeks.push({ from: url.searchParams.get('from')!, to: url.searchParams.get('to')! });
      }
    });
    renderAtDriver('driver-1');
    await screen.findByText('Weekly trend');
    // The 30-day period plus one call per week it spans.
    await vi.waitFor(() => expect(weeks.length).toBeGreaterThanOrEqual(5));
    // Every week but the first (clipped to the period start) begins on a
    // local Monday — never the Sunday `toISOString()` gave east of UTC.
    const periodFrom = weeks.map((w) => w.from).sort()[0];
    const later = weeks.filter((w) => w.from !== periodFrom);
    expect(later.length).toBeGreaterThanOrEqual(3);
    for (const week of later) expect(new Date(`${week.from}T00:00:00`).getDay()).toBe(1);
  });

  it('shows an error, not "no data", when the violations or trips fail', async () => {
    const fail = () => HttpResponse.json({ title: 'Boom', status: 500 }, { status: 500 });
    server.use(http.get('*/v1/analytics/driving/violations', fail), http.get('*/v1/trips', fail));
    renderAtDriver('driver-1');
    const recent = (await screen.findByText('Recent violations')).parentElement as HTMLElement;
    expect(await within(recent).findByText('Could not load driving scores.')).toBeInTheDocument();
    expect(within(recent).queryByText('No data for this range.')).not.toBeInTheDocument();
    const trips = screen.getByText('Trips').parentElement as HTMLElement;
    expect(await within(trips).findByText('Could not load driving scores.')).toBeInTheDocument();
  });
});
