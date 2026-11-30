import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { LiveVehicle } from '@/lib/api';
import type { LiveState } from '@/lib/liveStates';
import { StateChips } from '../../StateChips';

function state(slug: string, name: string, extra: Partial<LiveState> = {}): LiveState {
  return {
    slug,
    name,
    since: null,
    color: 'event-green',
    icon: null,
    priority: 0,
    showOnMap: true,
    showInUnitList: true,
    ...extra,
  };
}

const live = (activeStates: LiveState[], assetClass: 'POWERED' | 'UNPOWERED' = 'POWERED') =>
  ({ id: 'v1', assetClass, activeStates }) as unknown as LiveVehicle;

/** The unit list's state chips, as the Units table and the map's list draw them. */
describe('state chips', () => {
  it('lead with the primary state and name the configured ones beside it', () => {
    render(
      <StateChips
        live={live([
          state('door-open', 'Door open', {
            since: new Date(Date.now() - 5 * 60_000).toISOString(),
          }),
          state('in-geofence', 'In geofence "Depot"'),
          state('parked', 'Parked'),
        ])}
        status="stopped"
      />
    );
    const chips = screen.getAllByText(/Door open|In geofence|Parked/);
    expect(chips.map((chip) => chip.textContent?.split(/\d/)[0])).toEqual([
      'Door open',
      'In geofence "Depot"',
      'Parked',
    ]);
    expect(screen.getByText('Door open').textContent).toMatch(/5/);
  });

  it('fold what does not fit into a count', () => {
    render(
      <StateChips
        live={live([state('a', 'A'), state('b', 'B'), state('c', 'C'), state('d', 'D')])}
        status="moving"
        maxSecondary={1}
      />
    );
    expect(screen.queryByText('C')).not.toBeInTheDocument();
    expect(screen.getByText('+2')).toHaveAttribute('title', 'C, D');
  });

  it('hide a state flagged off the unit list', () => {
    render(
      <StateChips
        live={live([
          state('door-open', 'Door open', { showInUnitList: false }),
          state('moving', 'Moving'),
        ])}
        status="moving"
      />
    );
    expect(screen.queryByText('Door open')).not.toBeInTheDocument();
    expect(screen.getByText('Moving')).toBeInTheDocument();
  });

  it('never show an engine state on a towed asset', () => {
    render(
      <StateChips
        live={live([state('idling', 'Idling'), state('parked', 'Parked')], 'UNPOWERED')}
        status="stopped"
        assetClass="UNPOWERED"
      />
    );
    expect(screen.queryByText('Idling')).not.toBeInTheDocument();
    expect(screen.getByText('Parked')).toBeInTheDocument();
  });

  it('fall back to the status chip before the snapshot has a state', () => {
    render(<StateChips live={undefined} status="moving" />);
    expect(screen.getByText('Moving')).toBeInTheDocument();
  });
});
