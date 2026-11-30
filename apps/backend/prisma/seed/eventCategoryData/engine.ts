import type { CategoryDefinition } from '../eventCategoryTypes.js';

export const engineCategory: CategoryDefinition = {
  slug: 'engine',
  name: 'Engine',
  description: 'Engine operation events',
  domain: 'GENERAL',
  eventTypes: [
    {
      slug: 'engine_hours',
      name: 'Engine hours',
      description: 'Engine runtime tracking',
      triggerType: 'DURATION',
      triggerConfig: {
        condition: { field: 'ignition', operator: 'eq', value: 1 },
        minDuration: 0,
      },
      outputConfig: {},
      severity: 'LOW',
    },
    {
      slug: 'idle',
      name: 'Idle',
      description: 'Engine running without movement',
      triggerType: 'DURATION',
      // Not moving, as the idle calculator counts it while the ignition is
      // on (under 5 km/h, else the tracker's movement flag). The calculator
      // reads only `minDuration` from here.
      triggerConfig: {
        condition: { field: 'movement', operator: 'eq', value: 0 },
        minDuration: 300,
      },
      outputConfig: {},
      severity: 'LOW',
    },
  ],
};
