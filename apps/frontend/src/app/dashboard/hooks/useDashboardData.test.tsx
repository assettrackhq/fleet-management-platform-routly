import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithRouter } from '@/test/renderWithRouter';

/**
 * What the fleet screen asks the API for, which is the part of this hook that
 * can be wrong without anything on screen looking wrong.
 *
 * Two things it got wrong when the period selector was taken out: it stopped
 * naming a day, so the figures became the server's day rather than the
 * reader's, and it kept fetching the whole fleet for a view that no longer
 * draws a map.
 */

const idle = { data: undefined, isLoading: false, error: null, refetch: vi.fn() };

vi.mock('@/hooks', () => ({
  useFleetSummary: vi.fn(() => idle),
  useVehicles: vi.fn(() => idle),
  useFleetLive: vi.fn(() => idle),
}));

vi.mock('@/hooks/useAllVehicles', () => ({
  useAllVehicles: vi.fn(() => idle),
}));

import { useFleetSummary, useVehicles } from '@/hooks';
import { useAllVehicles } from '@/hooks/useAllVehicles';
import { todayRange } from './today';
import { useDashboardData } from './useDashboardData';

function Probe({ isMapView = false }: { isMapView?: boolean }) {
  useDashboardData(isMapView);
  return <output aria-label="mounted" />;
}

/** The router mounts its route asynchronously, so the hook has not run yet. */
async function mount(ui: React.ReactElement, url?: string) {
  renderWithRouter(ui, url);
  await screen.findByLabelText('mounted');
}

describe('what the fleet screen fetches', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("asks for the reader's day rather than leaving the day to the server", async () => {
    const today = todayRange();
    await mount(<Probe />);

    expect(vi.mocked(useFleetSummary)).toHaveBeenCalledWith({
      from: today.from,
      to: today.to,
      groupId: undefined,
    });
    expect(vi.mocked(useVehicles).mock.calls[0][0]).toMatchObject({
      from: today.from,
      to: today.to,
    });
  });

  it('leaves the whole fleet unfetched on the table views, which draw no map', async () => {
    await mount(<Probe />);

    expect(vi.mocked(useAllVehicles).mock.calls[0][1]).toEqual({ enabled: false });
    expect(vi.mocked(useVehicles).mock.calls[0][1]).toEqual({ enabled: true });
  });

  it('fetches the whole fleet and no page for the map', async () => {
    await mount(<Probe isMapView />);

    expect(vi.mocked(useAllVehicles).mock.calls[0][1]).toEqual({ enabled: true });
    expect(vi.mocked(useVehicles).mock.calls[0][1]).toEqual({ enabled: false });
  });

  it('carries the group filter from the URL into both questions', async () => {
    await mount(<Probe />, '/?group=g1');

    expect(vi.mocked(useFleetSummary).mock.calls[0][0]).toMatchObject({ groupId: 'g1' });
    expect(vi.mocked(useVehicles).mock.calls[0][0]).toMatchObject({ groupId: 'g1' });
  });
});
