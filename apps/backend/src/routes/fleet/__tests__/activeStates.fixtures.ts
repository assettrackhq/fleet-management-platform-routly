import type { StateDisplay } from '../../../services/fleetStream/activeStates/index.js';

export function display(
  slug: string,
  overrides: Partial<StateDisplay['display']> = {},
  extra: Partial<StateDisplay> = {}
): StateDisplay {
  return {
    slug,
    name: slug,
    stateMode: 'STATEFUL',
    display: {
      showOnMap: true,
      showInUnitList: true,
      color: null,
      icon: null,
      priority: 0,
      holdMinutes: 0,
      ...overrides,
    },
    ...extra,
  };
}

export const displays = () =>
  new Map<string, StateDisplay>([
    ['moving', display('moving', { color: 'event-green', priority: 10 })],
    ['idling', display('idling', { color: 'event-yellow', priority: 20 })],
    ['parked', display('parked', { color: 'muted', priority: 5 })],
    ['offline', display('offline', { color: 'event-red', priority: 100 })],
    ['in-geofence', display('in-geofence', { color: 'event-indigo', priority: 30 })],
    ['door-open', display('door-open', { color: 'event-orange', priority: 40 })],
    [
      'hidden-type',
      display('hidden-type', { showOnMap: false, showInUnitList: false, priority: 999 }),
    ],
  ]);
