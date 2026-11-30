import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FleetMapView } from '../../FleetMapView';
import type { FleetRow } from '../../fleet-table';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/dashboard/vehicles/v1">{children}</a>,
}));
vi.mock('../../GroupFilter', () => ({ GroupFilter: () => null }));
vi.mock('../../FleetMapInner', () => ({
  default: ({ onSelectVehicle }: { onSelectVehicle: (id: string) => void }) => (
    <button type="button" onClick={() => onSelectVehicle('v1')}>
      Map marker
    </button>
  ),
}));

const vehicle: FleetRow = {
  id: 'v1',
  name: 'Delivery van',
  plateNumber: 'WA 1234',
  status: 'moving',
  speed: 40,
  location: 'Warsaw',
  fuel: null,
  lat: 52.2,
  lng: 21,
  lastSeen: '2026-10-14T08:00:00.000Z',
};
function Fleet() {
  const [selectedId, select] = useState<string | null>(null);
  return (
    <FleetMapView
      vehicles={[vehicle]}
      selectedId={selectedId}
      onSelectVehicle={select}
      search=""
      onSearchChange={vi.fn()}
      state={[]}
      onStateChange={vi.fn()}
      states={[]}
      group="all"
      onGroupChange={vi.fn()}
      panel={<p>Desktop unit panel</p>}
    />
  );
}

afterEach(() => vi.restoreAllMocks());

describe('live map at phone width', () => {
  it('keeps count and search in the sheet and opens a compact vehicle from the list or map', async () => {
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
    render(<Fleet />);
    const sheet = screen.getByRole('region', { name: '1 vehicle' });
    expect(within(sheet).getByPlaceholderText('Search')).toBeInTheDocument();
    expect(screen.queryByText('Desktop unit panel')).not.toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: /Delivery van/ }));
    const card = screen.getByRole('region', { name: 'Delivery van' });
    expect(within(card).getByRole('heading', { name: 'Delivery van' })).toBeInTheDocument();
    expect(within(card).getByText('WA 1234')).toBeInTheDocument();
    expect(within(card).getByText(/Last seen/)).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Open vehicle →' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to vehicle list' }));
    expect(screen.getByRole('region', { name: '1 vehicle' })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Map marker' }));
    expect(screen.getByRole('heading', { name: 'Delivery van' })).toBeInTheDocument();
  });
});
