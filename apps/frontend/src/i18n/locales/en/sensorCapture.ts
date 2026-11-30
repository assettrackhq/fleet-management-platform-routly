import type { RuSensorCapture } from '../ru/sensorCapture.js';

export const enSensorCapture: RuSensorCapture = {
  sensorCapture: {
    outputTitle: 'Sensor values at the event',
    outputHint:
      "Each event stores the value of the unit's first sensor of every chosen type, from the last message at or before the event and no older than 15 minutes. Without such a message the value stays empty.",
    empty: 'No unit has sensors yet. Add sensors to units to capture their values.',
    loadFailed: "Could not load the units' sensors.",
    limit: 'Up to {{max}} sensors can be chosen.',
    units_one: '{{count}} unit',
    units_few: '{{count}} units',
    units_many: '{{count}} units',
    units_other: '{{count}} units',
    noUnits: 'no unit has it',
    group: 'Sensors at the event',
    section: 'Sensors at the event',
    column: '{{sensor}} (at the event)',
    on: 'On',
    off: 'Off',
  },
};
