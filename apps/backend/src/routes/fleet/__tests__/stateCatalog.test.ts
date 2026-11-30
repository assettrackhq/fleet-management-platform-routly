import { describe, expect, it } from 'vitest';
import {
  assembleActiveStates,
  type StateDisplay,
  stateCatalog,
} from '../../../services/fleetStream/activeStates/index.js';

function display(
  slug: string,
  overrides: Partial<StateDisplay['display']> = {},
  stateMode: StateDisplay['stateMode'] = 'STATEFUL'
): StateDisplay {
  return {
    slug,
    name: slug,
    stateMode,
    display: {
      showOnMap: true,
      showInUnitList: true,
      color: null,
      icon: null,
      priority: 0,
      holdMinutes: 0,
      ...overrides,
    },
  };
}

const displays = new Map<string, StateDisplay>(
  [
    display('moving', { color: 'event-green', priority: 10 }, 'POINT'),
    display('parked', { priority: 5 }, 'POINT'),
    display('door-open', { color: 'event-orange', priority: 40, showOnMap: false }),
    display('hidden-type', { showOnMap: false, showInUnitList: false, priority: 99 }),
    display('harsh-braking', {}, 'POINT'),
    display('panic', { holdMinutes: 15, priority: 60 }, 'POINT'),
    // A calculator's slug: its rows are the calculator's, never a configured state.
    display('trip', { priority: 70 }),
  ].map((entry) => [entry.slug, entry])
);

describe('stateCatalog', () => {
  it('lists the states a vehicle can show, highest priority first', () => {
    expect(stateCatalog(displays).map((entry) => entry.slug)).toEqual([
      'panic',
      'door-open',
      'moving',
      'parked',
    ]);
  });

  it('carries where each state draws', () => {
    const door = stateCatalog(displays).find((entry) => entry.slug === 'door-open');
    expect(door).toMatchObject({ showOnMap: false, showInUnitList: true, color: 'event-orange' });
  });
});

describe('active state visibility', () => {
  it('tells the map a list-only state apart from one it draws', () => {
    const states = assembleActiveStates({
      status: 'moving',
      openStates: [{ type: 'door-open', begin: new Date('2026-10-07T11:00:00Z') }],
      displays,
    });
    expect(states.map(({ slug, showOnMap }) => [slug, showOnMap])).toEqual([
      ['door-open', false],
      ['moving', true],
    ]);
  });
});
