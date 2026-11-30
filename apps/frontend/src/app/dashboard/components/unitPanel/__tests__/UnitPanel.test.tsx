import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { FleetRow } from '@/app/dashboard/components/fleet-table';
import { UnitPanel } from '../UnitPanel';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, ...rest }: { children: React.ReactNode }) => <a {...rest}>{children}</a>,
}));

vi.mock('@/hooks/useFleetLive', () => ({
  useVehicleLive: () => ({
    live: {
      id: 'v1',
      status: 'moving',
      assetClass: 'POWERED',
      lastSeen: new Date().toISOString(),
      position: { lat: 52.22, lon: 21.01, course: 90 },
      place: { label: 'Depot', source: 'geofence' },
      sensors: { speed: 54, fuelLevel: 62.4 },
      fuelTankVolume: 400,
      driver: { id: 'd1', name: 'Anna' },
      currentDriver: { id: 'd1', name: 'Anna', since: new Date().toISOString(), source: 'MANUAL' },
      activeStates: [
        {
          slug: 'moving',
          name: 'Moving',
          since: null,
          color: 'event-green',
          icon: null,
          priority: 10,
        },
      ],
    },
    channels: [{ key: 'speed', unit: 'km/h', kind: 'number', precision: 0 }],
  }),
}));

vi.mock('@/hooks/useVehicles', () => ({
  useVehicle: () => ({ data: undefined }),
}));

vi.mock('@/hooks/useTrips', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useTrips')>()),
  useTripsSummary: () => ({ data: { totalTrips: 3, totalDistance: 12.5, totalDuration: 3600 } }),
}));

const useVehicleEvents = vi.fn((_id: string, _params: { type?: string }) => ({
  data: { data: [] },
}));
vi.mock('@/hooks/useEvents', () => ({
  useVehicleEvents: (id: string, params: { type?: string }) => useVehicleEvents(id, params),
}));

vi.mock('@/hooks/useMaintenance', () => ({
  useMaintenancePlans: () => ({ data: [], isLoading: false }),
  useMaintenanceRecords: () => ({ data: { data: [] } }),
}));

vi.mock('@/components/vehicle/overview/periodTotals', () => ({
  usePeriodTotals: () => ({
    totals: new Map([
      ['idle', { seconds: 600 }],
      ['trip', { seconds: 1800 }],
    ]),
    isLoading: false,
  }),
}));

const row = {
  id: 'v1',
  name: 'Truck 021',
  plateNumber: 'T-021',
  status: 'moving',
  assetClass: 'POWERED',
} as unknown as FleetRow;

describe('UnitPanel', () => {
  it('names the unit and links out twice', () => {
    render(<UnitPanel row={row} onClose={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Truck 021' })).toBeInTheDocument();
    expect(screen.getByText('T-021')).toBeInTheDocument();

    const expand = screen.getByRole('link', { name: 'Open full page' });
    expect(expand).toHaveAttribute('href', '/dashboard/vehicles/v1');
    expect(expand).not.toHaveAttribute('target');

    const popup = screen.getByRole('link', { name: 'Open in new window' });
    expect(popup).toHaveAttribute('target', '_blank');
  });

  it('draws the widget cards with links to the matching tabs', () => {
    render(<UnitPanel row={row} onClose={vi.fn()} />);

    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    for (const title of ['Now', 'Sensors', 'Today', 'Events', 'Maintenance', 'Registry', 'Fuel']) {
      expect(headings).toContain(title);
    }
  });

  it('opens a widget into its category, and steps back from it', () => {
    const onDrill = vi.fn();
    const { rerender } = render(<UnitPanel row={row} onClose={vi.fn()} onDrill={onDrill} />);

    fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(onDrill).toHaveBeenLastCalledWith({ section: 'trips' });

    rerender(
      <UnitPanel row={row} onClose={vi.fn()} drill={{ section: 'maintenance' }} onDrill={onDrill} />
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Maintenance' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to the unit' }));
    expect(onDrill).toHaveBeenLastCalledWith({});
  });

  it('reads the events type filter from the drill-down in the URL', () => {
    render(
      <UnitPanel
        row={row}
        onClose={vi.fn()}
        drill={{ section: 'events', eventType: 'harsh_braking' }}
        onDrill={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Events' })).toBeInTheDocument();
    const types = useVehicleEvents.mock.calls.map(([, params]) => params.type);
    expect(types).toContain('harsh_braking');
  });
});
