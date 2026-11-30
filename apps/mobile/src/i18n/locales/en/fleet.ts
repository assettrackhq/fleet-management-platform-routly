export const fleet = {
  fitAll: 'Fit all',
  vehicles: 'Vehicles',
  drivers: 'Drivers',
  searchVehicles: 'Search name, plate or driver',
  searchDrivers: 'Search drivers',
  noVehicles: 'No vehicles yet',
  noMatches: 'Nothing matches this filter',
  noDrivers: 'No drivers yet',
  showZones: 'Show zones',
  hideZones: 'Hide zones',
  alerts: 'Alerts',
  myLocation: 'My location',
  group: 'Group',
  allGroups: 'All groups',
  filterByGroup: 'Filter by group',
  filterByStatus: 'Filter vehicles by status',
  showVehiclesOrDrivers: 'Show vehicles or drivers',
  noVehicleAssigned: 'No vehicle assigned',
} as const;

export const map = {
  webTitle: 'Map view',
  webBody_zero: 'The map is drawn in the iOS and Android app.',
  webBody_one: 'The map is drawn in the iOS and Android app. Showing {{count}} vehicle.',
  webBody_other: 'The map is drawn in the iOS and Android app. Showing {{count}} vehicles.',
  webMore_one: '+{{count}} more vehicle',
  webMore_other: '+{{count}} more vehicles',
} as const;

export const time = {
  justNow: 'just now',
  minutesAgo: '{{value}}m ago',
  hoursAgo: '{{value}}h ago',
  daysAgo: '{{value}}d ago',
  seconds: '{{value}}s',
  minutes: '{{value}}m',
  hoursMinutes: '{{hours}}h {{minutes}}m',
} as const;

export const status = {
  moving: 'Moving',
  idle: 'Idling',
  parked: 'Stopped',
  offline: 'No signal',
} as const;

export const statusTowed = {
  moving: 'In motion',
  idle: 'In motion',
  parked: 'At rest',
  offline: 'No signal',
} as const;

export const vehicle = {
  unnamed: 'Unnamed',
  title: 'Vehicle',
  today: 'Today',
  distance: 'Distance',
  trips: 'Trips',
  idling: 'Idling',
  speeding: 'Speeding',
  recentEvents: 'Recent events',
  viewAll: 'View all',
  lastReported: 'Last reported {{when}}',
  fuel: 'Fuel',
  fuelInDays: '{{amount}} in 7 days',
  drivingScore: 'Driving score',
  scoreOverDays: '{{level}} over 7 days',
  harshSummary: '{{stops}} harsh stops · {{starts}} harsh starts',
} as const;

export const driver = {
  unassigned: 'Unassigned',
  title: 'Driver',
  call: 'Call',
  message: 'Message',
  emailAction: 'Email',
  open: 'Open',
  drivingLast7: 'Driving, last 7 days',
  driving: 'Driving',
  harshEvents: 'Harsh events',
  recentTrips: 'Recent trips',
  licence: 'Licence',
} as const;

export const zone = {
  events: {
    enter: 'Entered',
    exit: 'Left',
    leftTooSoon: 'Left too soon',
    overstayed: 'Overstayed',
    speedingInside: 'Speeding inside',
    atSpeed: 'at {{speed}} km/h',
  },
  title: 'Zone',
  radius: 'Radius',
  shape: 'Shape',
  polygon: 'Polygon',
  speedLimit: 'Speed limit',
  visits: 'Visits',
  averageStay: 'Average stay',
  alertsOn: 'Alerts on',
  entry: 'entry',
  exit: 'exit',
  recentActivity: 'Recent activity',
  nothingCrossed: 'Nothing has crossed this zone yet',
} as const;
