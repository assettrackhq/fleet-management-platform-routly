import type { RuRecalculation } from '../ru/recalculation.js';

export const enRecalculation: RuRecalculation = {
  recalculation: {
    offer: {
      fuel: 'Settings changed. Recalculate fills and drains for a period?',
      trip: 'Settings changed. Recalculate trips for a period?',
    },
    from: 'From',
    to: 'To',
    start: 'Recalculate',
    dismiss: 'Not now',
    maxDays: 'At most 7 days: that is how long raw messages are kept.',
    limit: {
      fuel: 'A recalculation replays the fuel level as it was stored: a change to which level sensors are summed applies to new data only. Fill and drain criteria and filtration apply to the whole period.',
      trip: 'A recalculation sees stored data only: trips are cut on the stored ignition, not a chosen ignition sensor; the private-use sensor is not read; engine RPM is left out of the eco score. Trip types, notes, expenses and drivers are kept.',
    },
    started: 'Recalculation started',
    busy: 'A recalculation is already running in this organization',
    running: 'Recalculating: {{done}} of {{total}}',
    done: 'Recalculated: {{added}} added, {{removed}} removed',
    failed: 'Recalculation failed: {{error}}',
  },
};
