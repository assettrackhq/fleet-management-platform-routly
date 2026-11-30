import type { RuDrilldown } from '../ru/drilldown.js';

/** A unit panel widget opened into its category (#85). */
export const enDrilldown: RuDrilldown = {
  drilldown: {
    back: 'Back to the unit',
    pickDay: 'Pick a day',
    sections: {
      trips: 'Trips',
      events: 'Events',
      sensors: 'Sensors',
      fuel: 'Fuel',
      maintenance: 'Maintenance',
    },
    events: {
      open: 'Open event',
      noPosition: 'No position',
    },
    fuel: {
      none: 'No fills or drains this day',
    },
    maintenance: {
      open: 'Open record',
    },
    trips: {
      open: 'Open trip',
      hide: 'Hide the trip',
    },
  },
};
