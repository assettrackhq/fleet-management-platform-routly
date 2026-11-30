import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { RecordPager } from '../RecordPager';
import { RecordPanel } from '../RecordPanel';
import type { RecordDescriptor } from '../types';

/** The shell under a real router, so a link that reloads the document shows. */
function renderAtDashboard(ui: ReactNode) {
  const rootRoute = createRootRoute();
  const dashboard = createRoute({
    getParentRoute: () => rootRoute,
    path: '/dashboard',
    component: () => <>{ui}</>,
  });
  const vehicle = createRoute({
    getParentRoute: () => rootRoute,
    path: '/dashboard/vehicles/$id',
    component: () => <p>full page</p>,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([dashboard, vehicle]),
    history: createMemoryHistory({ initialEntries: ['/dashboard'] }),
  });
  return render(<RouterProvider router={router} />);
}

const descriptor: RecordDescriptor = {
  icon: <span>icon</span>,
  title: 'Truck 021',
  record: { type: 'vehicle', id: 'v1', list: 'fleet-units' },
  sections: [{ title: 'General', defaultOpen: true, fields: [{ label: 'Name', value: 'T-021' }] }],
};

const panel = {
  descriptor,
  tab: 'home',
  onTabChange: vi.fn(),
  onClose: vi.fn(),
  homeLabel: 'Home',
  expandLabel: 'Open full page',
  windowLabel: 'Open in new window',
  closeLabel: 'Close panel',
};

describe('record shell navigation', () => {
  it('expands without reloading the application', async () => {
    renderAtDashboard(<RecordPanel {...panel} />);

    const expand = await screen.findByRole('link', { name: 'Open full page' });
    expect(expand).toHaveAttribute('href', '/dashboard/vehicles/v1?list=fleet-units');
    fireEvent.click(expand, { button: 0 });

    expect(await screen.findByText('full page')).toBeInTheDocument();
  });

  it('keeps the new window a new document', async () => {
    renderAtDashboard(<RecordPanel {...panel} />);

    const popup = await screen.findByRole('link', { name: 'Open in new window' });
    expect(popup).toHaveAttribute('target', '_blank');
    expect(popup).toHaveAttribute('href', '/dashboard/vehicles/v1?list=fleet-units');
  });

  it('steps to the next record without reloading the application', async () => {
    renderAtDashboard(
      <RecordPager
        previousHref="/dashboard/vehicles/v1?list=fleet-units"
        nextHref="/dashboard/vehicles/v3?list=fleet-units"
        positionText="2 of 3"
        previousLabel="Previous record"
        nextLabel="Next record"
      />
    );

    const next = await screen.findByRole('link', { name: 'Next record' });
    expect(next).toHaveAttribute('href', '/dashboard/vehicles/v3?list=fleet-units');
    fireEvent.click(next, { button: 0 });

    expect(await screen.findByText('full page')).toBeInTheDocument();
  });
});
