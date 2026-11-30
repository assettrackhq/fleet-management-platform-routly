import { server } from '@routly/mocks/node';
import type { UserRole } from '@routly/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createWrapper } from '@/test/utils';
import { DataTab } from '../tabs/data/DataTab';

// The signed-in role, switched per test: the raw sections are MANAGER and up.
const session = vi.hoisted(() => ({ role: 'MANAGER' as UserRole }));
vi.mock('@/hooks/useRole', () => ({
  useRole: () => ({
    role: session.role,
    isLoading: false,
    isAtLeast: (minimum: UserRole) => session.role !== 'USER' || minimum === 'USER',
    isAdmin: false,
    isSuperAdmin: false,
  }),
}));

const ID = 'veh_test';
const NOW = new Date().toISOString();
const RANGE = { from: new Date(Date.now() - 86_400_000).toISOString(), to: NOW };

const message = (minutesAgo: number, speed: number) => ({
  timestamp: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
  lat: 52.23,
  lon: 21.01,
  speed,
  course: 90,
  ignition: true,
  satellites: 11,
  params: {},
});

let logUrls: URL[] = [];

beforeEach(() => {
  session.role = 'MANAGER';
  logUrls = [];
  server.use(
    http.get('*/v1/vehicles/:id/state', () =>
      HttpResponse.json({
        vehicleId: ID,
        assetClass: 'POWERED',
        status: 'moving',
        statusSince: NOW,
        lastSeen: NOW,
        position: { lat: 52.23, lon: 21.01, course: 90, speed: 54, altitude: 100, satellites: 11 },
        place: null,
        sensors: [
          {
            key: 'speed',
            kind: 'channel',
            value: 54,
            unit: 'km/h',
            updatedAt: NOW,
            source: 'speed',
          },
        ],
        raw: { timestamp: NOW, columns: { speed: 54 }, params: { 'can.rpm': 1500 } },
      })
    ),
    http.get('*/v1/vehicles/:id/series', () =>
      HttpResponse.json({ bucketSeconds: 60, series: [] })
    ),
    http.get('*/v1/vehicles/:id/messages', ({ request }) => {
      const url = new URL(request.url);
      logUrls.push(url);
      const second = url.searchParams.get('cursor') === 'page-2';
      return HttpResponse.json({
        rows: second ? [message(30, 12)] : [message(1, 54), message(2, 61)],
        page: { limit: 200, nextCursor: second ? null : 'page-2' },
      });
    })
  );
});

afterEach(() => server.resetHandlers());

const renderTab = (towed = false) =>
  render(<DataTab vehicleId={ID} range={RANGE} towed={towed} />, { wrapper: createWrapper() });

describe('the Data tab', () => {
  it('shows a USER the sensors and charts, and neither raw section', async () => {
    session.role = 'USER';
    renderTab();
    expect(await screen.findByText('Sensors now')).toBeInTheDocument();
    expect(screen.getByText('Charts')).toBeInTheDocument();
    expect(screen.queryByText('Last message parameters')).not.toBeInTheDocument();
    expect(screen.queryByText('Message log')).not.toBeInTheDocument();
    expect(logUrls).toHaveLength(0);
  });

  it('shows a MANAGER the raw parameters and the log', async () => {
    renderTab();
    expect(await screen.findByText('Last message parameters')).toBeInTheDocument();
    expect(screen.getByText('Message log')).toBeInTheDocument();
    expect(await screen.findByText('can.rpm')).toBeInTheDocument();
  });

  it('sends the conditions as the where of the next request', async () => {
    renderTab();
    await waitFor(() => expect(logUrls).toHaveLength(1));
    // By the buttons' own text: a role query computes the name of every
    // element on the tab — sensors, charts, parameters and the log.
    fireEvent.click(screen.getByText('Add condition'));
    fireEvent.change(screen.getByLabelText('Parameter'), { target: { value: 'speed' } });
    fireEvent.change(screen.getByLabelText('Value'), { target: { value: '80' } });
    fireEvent.click(screen.getByText('Apply', { selector: 'button' }));
    await waitFor(() => expect(logUrls.at(-1)?.searchParams.get('where')).toBe('speed:gt:80'));
  });

  it('asks for the next page with the cursor it was given', async () => {
    renderTab();
    fireEvent.click(await screen.findByRole('button', { name: 'Show more' }));
    await waitFor(() => expect(logUrls.at(-1)?.searchParams.get('cursor')).toBe('page-2'));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
    );
  });

  it('has an ignition column for a truck and none for a trailer', async () => {
    const truck = renderTab(false);
    expect(await screen.findByRole('columnheader', { name: 'Ignition' })).toBeInTheDocument();
    truck.unmount();
    renderTab(true);
    await screen.findByRole('columnheader', { name: 'Satellites' });
    expect(screen.queryByRole('columnheader', { name: 'Ignition' })).not.toBeInTheDocument();
  });
});
