import { describe, expect, it } from 'vitest';
import type { LiveState } from '@/lib/liveStates';
import { stateTokenHex } from '@/lib/stateAppearance';
import { statusColors } from '../constants';
import { type MapVehicle, vehicleFeatures } from '../vehicleFeatures';

function state(slug: string, color: string, priority: number, extra: Partial<LiveState> = {}) {
  return {
    slug,
    name: slug,
    since: null,
    color,
    icon: null,
    priority,
    showOnMap: true,
    showInUnitList: true,
    ...extra,
  };
}

function unit(
  status: MapVehicle['status'],
  activeStates: LiveState[] | null,
  assetClass: 'POWERED' | 'UNPOWERED' = 'POWERED'
): MapVehicle {
  return {
    id: 'v1',
    name: 'Unit',
    status,
    assetClass,
    speed: 0,
    lat: 59.3,
    lng: 18.1,
    location: '',
    fuel: null,
    live: activeStates
      ? ({ id: 'v1', assetClass, activeStates } as unknown as MapVehicle['live'])
      : undefined,
  };
}

const propsOf = (vehicle: MapVehicle) =>
  vehicleFeatures([vehicle], null).data.features[0]?.properties ?? {};

describe('vehicle markers', () => {
  it('paint the highest-priority map state and count the rest', () => {
    const props = propsOf(
      unit('stopped', [state('door-open', 'event-orange', 40), state('parked', 'muted', 5)])
    );
    expect(props.color).toBe(stateTokenHex('event-orange'));
    expect(props.icon).toBe('state-event-orange');
    expect(props.stateCount).toBe(2);
  });

  it('leave a state flagged off the map out of the colour and the count', () => {
    const props = propsOf(
      unit('stopped', [
        state('door-open', 'event-orange', 40, { showOnMap: false }),
        state('parked', 'muted', 5),
      ])
    );
    expect(props.icon).toBe('state-muted');
    expect(props.stateCount).toBe(1);
  });

  it('never draw an engine state on a towed asset', () => {
    const props = propsOf(
      unit('idle', [state('idling', 'event-yellow', 20), state('parked', 'muted', 5)], 'UNPOWERED')
    );
    expect(props.icon).toBe('state-muted');
  });

  it('fall back to the status colour before the snapshot arrives', () => {
    const props = propsOf(unit('moving', null));
    expect(props.icon).toBe('moving');
    expect(props.color).toBe(statusColors.moving);
    expect(props.stateCount).toBe(0);
  });

  it('list every icon the features ask for', () => {
    const { icons } = vehicleFeatures(
      [unit('moving', null), unit('stopped', [state('door-open', 'event-orange', 40)])],
      null
    );
    expect([...icons.keys()].sort()).toEqual(['moving', 'state-event-orange']);
  });
});
