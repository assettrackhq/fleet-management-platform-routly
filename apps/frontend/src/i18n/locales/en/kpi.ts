import type { RuKpi } from '../ru/kpi.js';

const kpi: RuKpi['kpi'] = {
  vehicles: 'Vehicles',
  activeNow: 'Moving now',
  distance: 'Distance',
  idleTime: 'Idle time',
  incidents: 'Speeding & harsh driving',
  trips_one: '{{count}} trip',
  trips_few: '{{count}} trips',
  trips_many: '{{count}} trips',
  trips_other: '{{count}} trips',
  speeding: '{{count}} speeding',
};

// The screen with movable blocks — the fuel overview, for now.
const board: RuKpi['board'] = {
  customize: 'Customize',
  editingHint: 'Drag a block, or pull an edge to resize',
  save: 'Save layout',
  reset: 'Reset',
  addBack_one: 'Add back',
  addBack_few: 'Add back ({{count}})',
  addBack_many: 'Add back ({{count}})',
  addBack_other: 'Add back ({{count}})',
  hide: 'Hide {{name}}',
  saveFailed: 'Could not save the layout',
};

const dashboard: RuKpi['dashboard'] = {
  refresh: 'Refresh data',
  createReport: 'Create report',
  live: 'Live',
  reconnecting: 'Reconnecting…',
};

export const enKpi: RuKpi = {
  kpi,
  board,
  dashboard,
};
