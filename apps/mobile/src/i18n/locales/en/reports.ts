export const reports = {
  lastRun: 'Last run {{when}}',
  neverRun: 'Never run',
  nothingToShare: 'Nothing to share',
  sharingUnavailable: 'Sharing is not available on this device',
  title: 'Reports',
  templateCount: '{{count}} templates',
  noTemplates: 'No report templates — build one in the web app',
  systemTemplate: 'System template',
  run: 'Run {{period}}',
  running: 'Running…',
  share: 'Share as CSV',
  preparing: 'Preparing…',
  noRows: 'No rows for this period',
  showingFirst: 'Showing the first {{shown}} of {{total}}. Sharing sends all of them.',
  gone: 'This report no longer exists.',
  couldNotShare: 'Could not share',
  period: 'Report period',
  widgets: 'What to watch',
  choose: 'Choose',
  chooseWidgets: 'Choose which counts to show',
  noWidgets: 'No counts chosen. Pick what this fleet is judged on.',
  catalogue: 'Ready-made reports',
  catalogueHint: 'Tap one to run it for the period above.',
  openSaved: 'Report templates',
  categories: {
    activity: 'Activity',
    safety: 'Safety',
    fuel: 'Fuel and idling',
    fleet: 'Fleet and assignment',
  },
  presets: {
    drivingActivity: {
      name: 'Driving activity',
      description: 'Trips, distance and speed for every vehicle over the period.',
    },
    tripHistory: {
      name: 'Trip history',
      description: 'Every completed trip, with distance, duration and speed.',
    },
    dailyBreakdown: {
      name: 'Day by day',
      description: 'The same fleet totals, broken out per calendar day.',
    },
    stopHistory: {
      name: 'Stop history',
      description: 'Where vehicles stopped and parked, and for how long.',
    },
    safetySummary: {
      name: 'Safety summary',
      description: 'Harsh braking, acceleration, cornering and speeding per vehicle.',
    },
    driverScorecard: {
      name: 'Driver scorecard',
      description: 'Ranks drivers by their driving score, with the incidents behind it.',
    },
    speedingEvents: {
      name: 'Speeding events',
      description: 'Each speeding incident, with the speed reached and the limit.',
    },
    harshDriving: {
      name: 'Harsh driving log',
      description: 'Every harsh brake, acceleration and corner, in order.',
    },
    engineIdling: {
      name: 'Engine idling',
      description: 'Time burned with the engine on and the vehicle standing still.',
    },
    fuelEvents: {
      name: 'Fuel fills and drains',
      description: 'Refuelling and fuel-loss events, with volumes.',
    },
    fuelLosses: {
      name: 'Suspected fuel theft',
      description: 'Drops in fuel level that do not look like consumption.',
    },
    groupSummary: {
      name: 'By vehicle group',
      description: 'The same activity totals rolled up to each group rather than each vehicle.',
    },
    geofenceVisits: {
      name: 'Geofence visits',
      description: 'Arrivals at and departures from your depots, sites and customers.',
    },
    eventsSummary: {
      name: 'Everything that happened',
      description: 'Every event across the fleet, newest first.',
    },
    driverAssignment: {
      name: 'Driver assignment history',
      description: 'When the driver behind the wheel changed, and to whom.',
    },
  },
} as const;
